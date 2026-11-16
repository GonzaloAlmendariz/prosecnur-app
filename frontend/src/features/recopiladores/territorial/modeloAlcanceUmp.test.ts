import { describe, expect, test } from "vitest";

import { alcanceDeUmp } from "./modeloAlcanceUmp";

const ump = (inicio: number | null, fin: number | null, viviendas: number | null) => ({ rango_inicio: inicio, rango_fin: fin, viviendas });

describe("alcanceDeUmp", () => {
  test("con supuestos mide en visitas y dice la causa cuando la manzana no alcanza", () => {
    const a = alcanceDeUmp(ump(97, 104, 5), { respuesta: 0.5, ocupacion: 0.9 });
    expect(a.entrevistas).toBe(8);
    expect(a.visitas).toBeGreaterThan(8);
    expect(a.alcanza).toBe(false);
    expect(a.causa).toBe(`La ruta pide ${a.visitas} visitas con 50 % de respuesta y 90 % de ocupación y la manzana tiene 5 viviendas.`);
  });

  test("una manzana grande alcanza y no lleva causa", () => {
    const a = alcanceDeUmp(ump(1, 8, 200), { respuesta: 0.5 });
    expect(a.alcanza).toBe(true);
    expect(a.causa).toBe("");
  });

  test("sin supuestos compara viviendas con entrevistas", () => {
    expect(alcanceDeUmp(ump(1, 8, 5)).causa).toBe("La manzana tiene 5 viviendas para 8 entrevistas.");
    expect(alcanceDeUmp(ump(1, 8, 5)).visitas).toBeNull();
    expect(alcanceDeUmp(ump(1, 8, 12)).alcanza).toBe(true);
  });

  test("sin viviendas o sin rango no decide", () => {
    expect(alcanceDeUmp(ump(1, 8, null), { respuesta: 0.5 }).alcanza).toBeNull();
    expect(alcanceDeUmp(ump(null, null, 5), { respuesta: 0.5 }).alcanza).toBeNull();
  });
});
