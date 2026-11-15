import { describe, expect, it } from "vitest";
import { construirCuotasFaltante, type CuotaDeEntrada } from "./cuotasFaltanteModel";
import { tablaTelefonicaDelCliente } from "./SalidasTelefonicas";

// D4 del checklist de zonas (2026-11-15): la hoja del cliente telefónica lleva
// la misma fórmula en filas y total, sin techo, y "Faltan" sin compensar.
const cuota = (id: string, meta: number, efectivas: number): CuotaDeEntrada => ({
  id, actor: id, universe: 300, effective: efectivas, partial: 0, refusals: 0, pending: 0, meta, dailyPoints: [],
});

describe("hoja del cliente telefónica", () => {
  it("150 de 100 y 50 de 100: total 100 % y faltan 50", () => {
    const tabla = tablaTelefonicaDelCliente(construirCuotasFaltante({ cuotas: [cuota("A", 100, 150), cuota("B", 100, 50)], segmento: "Sede", sinAsignar: null }));
    expect(String(tabla?.total?.[3])).toBe("50");
    expect(String(tabla?.total?.[4])).toMatch(/^100/);
  });

  it("con todas sobre la meta el total no se recorta a 100 %", () => {
    const tabla = tablaTelefonicaDelCliente(construirCuotasFaltante({ cuotas: [cuota("A", 600, 618), cuota("B", 600, 665)], segmento: "Sede", sinAsignar: null }));
    expect(String(tabla?.total?.[4])).toMatch(/^106[.,]9/);
    expect(String(tabla?.total?.[3])).toBe("0");
  });
});
