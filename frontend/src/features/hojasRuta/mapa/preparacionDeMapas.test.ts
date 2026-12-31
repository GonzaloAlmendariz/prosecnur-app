import { beforeEach, describe, expect, it, vi } from "vitest";

const estado = vi.fn();
const preparar = vi.fn();
vi.mock("../../../api/hojasRutaMapas", () => ({
  apiEstadoDeMapas: (...a: unknown[]) => estado(...a),
  apiPrepararMapas: (...a: unknown[]) => preparar(...a),
}));

import { avanceDeMapas, esperarMapa, pausarMapas, reiniciarPreparacionDeMapas } from "./preparacionDeMapas";

const como = (o: object) => ({ listos: [], conCalles: [], fallidos: [], sinCalles: [], pausada: false, trabajando: true, ...o });

/** `true` cuando la espera ya terminó. */
function seguir(p: Promise<void>) {
  const r = { listo: false };
  void p.then(() => { r.listo = true; });
  return r;
}

beforeEach(() => {
  vi.useFakeTimers();
  reiniciarPreparacionDeMapas();
  estado.mockReset();
  preparar.mockReset();
});

describe("preparación de los mapas en segundo plano", () => {
  it("cada distrito sale en cuanto el suyo está escrito, en una sola cola", async () => {
    preparar.mockResolvedValue(como({}));
    estado.mockResolvedValueOnce(como({ listos: ["150101"] })).mockResolvedValue(como({ listos: ["150101", "150132"], trabajando: false }));
    const a = seguir(esperarMapa("150101"));
    const b = seguir(esperarMapa("150132"));
    await vi.advanceTimersByTimeAsync(10);
    expect(preparar).toHaveBeenCalledTimes(1);
    expect(preparar.mock.calls[0]?.[0]).toEqual(["150101", "150132"]);
    expect([a.listo, b.listo]).toEqual([false, false]);
    await vi.advanceTimersByTimeAsync(1300);
    expect([a.listo, b.listo]).toEqual([true, false]);
    await vi.advanceTimersByTimeAsync(1300);
    expect(b.listo).toBe(true);
  });

  it("el distrito que se mira de cerca pasa al frente y espera sus calles", async () => {
    preparar.mockResolvedValue(como({ listos: ["150101"] }));
    estado.mockResolvedValue(como({ listos: ["150101"], conCalles: ["150101"], trabajando: false }));
    const cerca = seguir(esperarMapa("150101", true));
    await vi.advanceTimersByTimeAsync(10);
    expect(preparar.mock.calls[0]?.[1]).toEqual(["150101"]);
    expect(cerca.listo).toBe(false);
    await vi.advanceTimersByTimeAsync(1300);
    expect(cerca.listo).toBe(true);
  });

  it("un distrito cuenta como listo solo con las calles que se le pidieron", async () => {
    preparar.mockResolvedValue(como({ listos: ["150101", "150132"], conCalles: ["150132"] }));
    void esperarMapa("150101", true);
    void esperarMapa("150132", true);
    await vi.advanceTimersByTimeAsync(10);
    expect(avanceDeMapas()).toMatchObject({ listos: 1, total: 2 });
  });

  it("en pausa sigue esperando y al continuar retoma", async () => {
    preparar.mockResolvedValue(como({ pausada: true, trabajando: false }));
    estado.mockResolvedValue(como({ pausada: true, trabajando: false }));
    const a = seguir(esperarMapa("150101"));
    await vi.advanceTimersByTimeAsync(20_000);
    expect(a.listo).toBe(false);
    preparar.mockResolvedValue(como({ listos: ["150101"], trabajando: false }));
    estado.mockResolvedValue(como({ listos: ["150101"], trabajando: false }));
    await pausarMapas(false);
    await vi.advanceTimersByTimeAsync(1300);
    expect(a.listo).toBe(true);
  });

  it("sin la cola, el mapa se pide directo", async () => {
    preparar.mockRejectedValue(new Error("sin conexión"));
    const a = seguir(esperarMapa("150101"));
    await vi.advanceTimersByTimeAsync(10);
    expect(a.listo).toBe(true);
  });

  it("un distrito sin cartografía no detiene a los demás", async () => {
    preparar.mockResolvedValue(como({ fallidos: ["150132"], listos: ["150101"], trabajando: false }));
    const a = seguir(esperarMapa("150101"));
    const b = seguir(esperarMapa("150132"));
    await vi.advanceTimersByTimeAsync(10);
    expect([a.listo, b.listo]).toEqual([true, true]);
  });
});
