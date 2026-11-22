import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import { renombrarTablero } from "../modelo/operaciones";
import type { Tablero } from "../modelo/tipos";
import { PAUSA_DE_GUARDADO_MS } from "./guardadoPorLotes";
import { crearTableroStore } from "./useTableroStore";

function backend(inicial: Tablero) {
  let doc = inicial;
  return {
    leer: vi.fn(async () => doc),
    guardar: vi.fn(async (d: Tablero, esperada: number) => {
      if (esperada !== doc.revision) throw Object.assign(new Error("cambió"), { code: "E_TABLERO_REVISION" });
      doc = { ...d, revision: doc.revision + 1 };
      return doc;
    }),
    plantilla: vi.fn(async () => ({ documento: doc, avisos: [] })),
    fuente: vi.fn(async () => ({ base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 1, con_peso: 1 }, ponderado: false, variables: [], avisos: [] })),
  };
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

async function abierto() {
  const r = backend({ ...tableroVacio(), revision: 2 });
  const store = crearTableroStore(r);
  await store.getState().cargar();
  return { r, store };
}

describe("historial en el store del tablero", () => {
  it("deshacer vuelve al título anterior, rehacer lo repone, y los dos se guardan", async () => {
    const { r, store } = await abierto();
    const s = () => store.getState();
    s().editar(renombrarTablero(s().documento!, "Uno"));
    s().editar(renombrarTablero(s().documento!, "Dos"));
    s().deshacer();
    expect(s().documento?.identidad.titulo).toBe("Uno");
    expect(s().estadoDeGuardado).toBe("pendiente");
    s().rehacer();
    expect(s().documento?.identidad.titulo).toBe("Dos");
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    // Una ráfaga, una escritura: con lo último que se ve.
    expect(r.guardar).toHaveBeenCalledTimes(1);
    expect(r.guardar.mock.calls[0][0].identidad.titulo).toBe("Dos");
  });

  it("deshacer después de guardar conserva la revisión vigente y no da conflicto", async () => {
    const { r, store } = await abierto();
    const s = () => store.getState();
    s().editar(renombrarTablero(s().documento!, "Uno"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(s().guardado?.revision).toBe(3);
    s().deshacer();
    expect(s().documento?.revision).toBe(3);
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenLastCalledWith(expect.objectContaining({ identidad: expect.objectContaining({ titulo: "" }) }), 3);
    expect(s().estadoDeGuardado).toBe("guardado");
  });

  it("un documento que no cambió no deja paso ni escritura", async () => {
    const { r, store } = await abierto();
    const s = () => store.getState();
    s().editar(renombrarTablero(s().documento!, ""));
    expect(s().historial.atras).toHaveLength(0);
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).not.toHaveBeenCalled();
  });

  it("editar sin historial no deja paso; cargar vacía el historial", async () => {
    const { store } = await abierto();
    const s = () => store.getState();
    s().editar(renombrarTablero(s().documento!, "Uno"), { historial: false });
    expect(s().historial.atras).toHaveLength(0);
    s().editar(renombrarTablero(s().documento!, "Dos"));
    expect(s().historial.atras).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    await s().cargar();
    expect(s().historial.atras).toHaveLength(0);
  });

  it("con el guardado en pausa no se escribe hasta reanudar", async () => {
    const { r, store } = await abierto();
    const s = () => store.getState();
    s().pausarGuardado();
    s().editar(renombrarTablero(s().documento!, "Uno"));
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS * 3);
    expect(r.guardar).not.toHaveBeenCalled();
    s().reanudarGuardado();
    await vi.advanceTimersByTimeAsync(PAUSA_DE_GUARDADO_MS);
    expect(r.guardar).toHaveBeenCalledTimes(1);
  });
});
