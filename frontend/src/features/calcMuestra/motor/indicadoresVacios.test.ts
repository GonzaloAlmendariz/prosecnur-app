import { describe, expect, test } from "vitest";
import { esIndicadorVacio } from "./indicadoresVacios";

const kpi = (label: string, value: number | null, texto?: string) => ({ label, value, texto });

describe("cabecera del diseño: cuándo un indicador no tiene cifra", () => {
  test("vacío es sin cifra y sin texto", () => {
    expect(esIndicadorVacio(kpi("Muestra", null))).toBe(true);
    expect(esIndicadorVacio(kpi("Método", null, "  "))).toBe(true);
    expect(esIndicadorVacio(kpi("Método", null, "alumnos por CH"))).toBe(false);
    expect(esIndicadorVacio(kpi("Universo", 0))).toBe(false);
  });
});
