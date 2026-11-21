import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { Tablero } from "../modelo/tipos";
import { crearGuardadoPorLotes, PAUSA_DE_GUARDADO_MS, type GuardarTablero } from "./guardadoPorLotes";

const conTitulo = (titulo: string, revision = 0): Tablero => ({
  ...tableroVacio(),
  revision,
  identidad: { titulo, subtitulo: "", logos: [] },
});

/** R de mentira: sube la revisión en uno y devuelve lo que recibió. */
function backend() {
  let vigente = 0;
  const llamadas: { titulo: string; esperada: number }[] = [];
  const guardar = vi.fn<GuardarTablero>(async (doc, esperada) => {
    llamadas.push({ titulo: doc.identidad.titulo, esperada });
    if (esperada !== vigente) throw Object.assign(new Error("cambió"), { code: "E_TABLERO_REVISION" });
    vigente += 1;
    return { ...doc, revision: vigente };
  });
  return { guardar, llamadas, cambiarPorFuera: () => { vigente += 1; } };
}

const eventos = () => ({ alGuardar: vi.fn(), alConflicto: vi.fn(), alError: vi.fn(), alEmpezar: vi.fn() });

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("guardado por lotes", () => {
  it("una ráfaga de cambios es una sola escritura, con el último documento", async () => {
    const r = backend();
    const ev = eventos();
    const g = crearGuardadoPorLotes(r.guardar, ev, { revision: 0 });
    for (let i = 1; i <= 10; i += 1) {
      g.programar(conTitulo(`v${i}`));
      await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS / 4);
    }
    expect(r.guardar).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.llamadas).toEqual([{ titulo: "v10", esperada: 0 }]);
    expect(ev.alGuardar).toHaveBeenCalledTimes(1);
    expect(ev.alGuardar.mock.calls[0][0].revision).toBe(1);
  });

  it("no escribe durante un arrastre; escribe al soltar", async () => {
    const r = backend();
    const g = crearGuardadoPorLotes(r.guardar, eventos(), { revision: 0 });
    g.pausar();
    g.programar(conTitulo("moviendo"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS * 5);
    expect(r.guardar).not.toHaveBeenCalled();
    g.reanudar();
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.llamadas).toEqual([{ titulo: "moviendo", esperada: 0 }]);
  });

  it("un cambio que llega mientras se escribe se escribe después, con la revisión nueva", async () => {
    let soltar: () => void = () => {};
    const llamadas: number[] = [];
    const guardar = vi.fn<GuardarTablero>((doc, esperada) => {
      llamadas.push(esperada);
      return new Promise<Tablero>((ok) => {
        soltar = () => ok({ ...doc, revision: esperada + 1 });
      });
    });
    const g = crearGuardadoPorLotes(guardar, eventos(), { revision: 4 });
    g.programar(conTitulo("a"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(llamadas).toEqual([4]);
    g.programar(conTitulo("b"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS * 3);
    expect(llamadas, "nunca dos escrituras a la vez").toEqual([4]);
    soltar();
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(llamadas).toEqual([4, 5]);
  });

  it("un 409 detiene el guardado y avisa; no se reintenta encima del trabajo de otro", async () => {
    const r = backend();
    const ev = eventos();
    const g = crearGuardadoPorLotes(r.guardar, ev, { revision: 0 });
    r.cambiarPorFuera();
    g.programar(conTitulo("mío"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(ev.alConflicto).toHaveBeenCalledTimes(1);
    g.programar(conTitulo("otro cambio"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS * 3);
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(g.ocupado()).toBe(true);
    g.reiniciar(1);
    g.programar(conTitulo("después de volver a cargar"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.llamadas.at(-1)).toEqual({ titulo: "después de volver a cargar", esperada: 1 });
  });

  it("otro error deja el cambio pendiente y guardarAhora lo vuelve a intentar", async () => {
    let falla = true;
    const guardar = vi.fn<GuardarTablero>(async (doc, esperada) => {
      if (falla) throw new Error("sin red");
      return { ...doc, revision: esperada + 1 };
    });
    const ev = eventos();
    const g = crearGuardadoPorLotes(guardar, ev, { revision: 0 });
    g.programar(conTitulo("a"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(ev.alError).toHaveBeenCalledTimes(1);
    expect(g.ocupado()).toBe(true);
    falla = false;
    await g.guardarAhora();
    expect(ev.alGuardar).toHaveBeenCalledTimes(1);
    expect(g.ocupado()).toBe(false);
  });
});
