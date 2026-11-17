import { describe, expect, it, vi } from "vitest";
import type { HojasRutaState } from "../../../api/hojasRuta";
import { leerEstadoAlEntrar } from "./estadoAlEntrar";

describe("leerEstadoAlEntrar", () => {
  it("dos montajes seguidos comparten una sola lectura del estado", async () => {
    let soltar: (estado: HojasRutaState) => void = () => {};
    const leer = vi.fn(() => new Promise<HojasRutaState>((resolver) => { soltar = resolver; }));
    const primera = leerEstadoAlEntrar(leer);
    const segunda = leerEstadoAlEntrar(leer);
    expect(leer).toHaveBeenCalledTimes(1);
    const estado = { active_phase: "field" } as unknown as HojasRutaState;
    soltar(estado);
    await expect(primera).resolves.toBe(estado);
    await expect(segunda).resolves.toBe(estado);
  });

  it("terminada la lectura, la siguiente entrada vuelve a pedir el estado", async () => {
    const leer = vi.fn(async () => ({ active_phase: "field" }) as unknown as HojasRutaState);
    await leerEstadoAlEntrar(leer);
    await leerEstadoAlEntrar(leer);
    expect(leer).toHaveBeenCalledTimes(2);
  });

  it("una lectura fallida no queda pegada", async () => {
    const falla = vi.fn(async (): Promise<HojasRutaState> => { throw new Error("sin backend"); });
    await expect(leerEstadoAlEntrar(falla)).rejects.toThrow("sin backend");
    const leer = vi.fn(async () => ({ active_phase: "field" }) as unknown as HojasRutaState);
    await leerEstadoAlEntrar(leer);
    expect(leer).toHaveBeenCalledTimes(1);
  });
});
