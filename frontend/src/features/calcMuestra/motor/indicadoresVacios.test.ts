import { describe, expect, test } from "vitest";
import { agruparPendientes, esIndicadorVacio } from "./indicadoresVacios";

const kpi = (label: string, value: number | null, texto?: string) => ({ label, value, texto });

describe("cabecera del diseño: cuándo un indicador no tiene cifra", () => {
  test("vacío es sin cifra y sin texto", () => {
    expect(esIndicadorVacio(kpi("Muestra", null))).toBe(true);
    expect(esIndicadorVacio(kpi("Método", null, "  "))).toBe(true);
    expect(esIndicadorVacio(kpi("Método", null, "alumnos por CH"))).toBe(false);
    expect(esIndicadorVacio(kpi("Universo", 0))).toBe(false);
  });
});

describe("agrupar los indicadores pendientes de un grupo", () => {
  const g = (label: string, value: number | null, grupo?: string) => ({ label, value, grupo });

  test("con todo el grupo pendiente sale una sola celda en el lugar del primero", () => {
    const celdas = agruparPendientes([
      g("Universo", 10),
      g("A", null, "resultado"),
      g("B", null, "resultado"),
      g("C", null, "resultado"),
      g("D", null, "resultado"),
    ]);
    expect(celdas.map((c) => c.tipo)).toEqual(["indicador", "pendientes"]);
    const agrupada = celdas[1];
    expect(agrupada.tipo === "pendientes" && agrupada.indicadores.map((i) => i.label)).toEqual(["A", "B", "C", "D"]);
  });

  test("basta una cifra en el grupo para que cada indicador conserve su celda", () => {
    const celdas = agruparPendientes([g("A", 5, "resultado"), g("B", null, "resultado"), g("C", null, "resultado")]);
    expect(celdas.map((c) => c.tipo)).toEqual(["indicador", "indicador", "indicador"]);
  });

  test("un grupo de un solo indicador y los que no tienen grupo no se agrupan", () => {
    const celdas = agruparPendientes([g("A", null, "solo"), g("B", null), g("C", null)]);
    expect(celdas.map((c) => c.tipo)).toEqual(["indicador", "indicador", "indicador"]);
  });
});
