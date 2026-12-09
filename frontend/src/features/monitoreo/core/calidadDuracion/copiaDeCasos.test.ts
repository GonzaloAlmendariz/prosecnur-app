import { describe, expect, it } from "vitest";
import { mensajeDeCasosCortos } from "./copiaDeCasos";
import type { CasoDeDuracion } from "./calidadDuracionModelo";

const caso = (parcial: Partial<CasoDeDuracion>): CasoDeDuracion => ({
  caso: "", responsable: "Ana", fecha: "", segundos: 0, clase: "normal", responseId: "", ...parcial,
} as CasoDeDuracion);

describe("copiar los casos cortos de un responsable", () => {
  it("una línea por caso, sin el tipo de llave y con el motivo", () => {
    const texto = mensajeDeCasosCortos("Ana", [
      caso({ caso: "1106", fecha: "2026-06-09", segundos: 124 }),
      caso({ caso: "email:ana@ejemplo.pe", fecha: "", segundos: 40, clase: "corta" }),
    ], "1 min");
    const lineas = texto.split("\n");
    expect(lineas[0]).toBe("Envíos válidos de Ana en el 10 % más corto o de menos de 1 min (2)");
    expect(lineas[1]).toMatch(/^1106, .+, 2 min 04 s, 10 % más corto$/);
    expect(lineas[2]).toBe("ana@ejemplo.pe, Sin fecha, 40 s, Menos de 1 min");
  });
});
