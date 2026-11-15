import { describe, expect, it } from "vitest";
import { anchoDeBarra, avanceContraMetas } from "./avanceContraMetas";

// D4 del checklist de zonas (2026-11-15): la misma fórmula en filas y total,
// sin techo, y "Faltan" sin compensar entre grupos.
describe("avanceContraMetas", () => {
  it("150 de 100 y 50 de 100: el total es 100 % y faltan 50", () => {
    const avance = avanceContraMetas([{ efectivas: 150, meta: 100 }, { efectivas: 50, meta: 100 }]);
    expect(avance.filas.map((fila) => fila.avancePct)).toEqual([150, 50]);
    expect(avance.avancePct).toBe(100);
    expect(avance.faltan).toBe(50);
    expect(avance.gruposBajoMeta).toBe(1);
  });

  it("con todos sobre la meta el total no se recorta a 100 %", () => {
    // El caso del checklist: 1283 de 1200 en la cabecera.
    const avance = avanceContraMetas([{ efectivas: 663, meta: 600 }, { efectivas: 620, meta: 600 }]);
    expect(avance.efectivas).toBe(1283);
    expect(avance.meta).toBe(1200);
    expect(Math.round(avance.avancePct ?? 0)).toBe(107);
    expect(avance.avancePct).not.toBe(100);
    expect(avance.faltan).toBe(0);
  });

  it("un grupo sin meta queda fuera del total y no tiene avance", () => {
    const avance = avanceContraMetas([{ efectivas: 40, meta: 50 }, { efectivas: 9, meta: null }, { efectivas: 3, meta: 0 }]);
    expect(avance.filas[1]).toMatchObject({ avancePct: null, faltan: null, meta: null });
    expect(avance.efectivas).toBe(40);
    expect(avance.meta).toBe(50);
    expect(avance.avancePct).toBe(80);
    expect(avance.faltan).toBe(10);
  });

  it("sin ninguna meta el total es nulo", () => {
    const avance = avanceContraMetas([{ efectivas: 5, meta: null }]);
    expect(avance.meta).toBeNull();
    expect(avance.avancePct).toBeNull();
    expect(avance.faltan).toBeNull();
  });

  it("el ancho de la barra sí topa en 100", () => {
    expect(anchoDeBarra(141)).toBe(100);
    expect(anchoDeBarra(40)).toBe(40);
    expect(anchoDeBarra(null)).toBe(0);
  });
});
