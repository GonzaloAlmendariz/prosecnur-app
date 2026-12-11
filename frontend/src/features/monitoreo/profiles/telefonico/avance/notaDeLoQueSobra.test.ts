import { describe, expect, it } from "vitest";
import { notaDeLoQueSobra } from "./cuotasFaltanteModel";

// Caso del proyecto de prueba telefónico: 226 de 400, Centro 52 de 50. Faltan
// 176 (no 174) porque las 2 de más no cubren a las otras regiones.
describe("notaDeLoQueSobra", () => {
  it("explica por qué faltan no es meta menos efectivas", () => {
    const filas = [
      { nombre: "Lima", meta: 143, efectivas: 82 },
      { nombre: "Centro", meta: 50, efectivas: 52 },
      { nombre: "Oriente", meta: 50, efectivas: 16 },
    ];
    expect(notaDeLoQueSobra(filas)).toBe("2 efectivas de Centro pasan su meta y no cubren lo que falta en otras");
  });

  it("concuerda en singular y enumera varias cuotas", () => {
    expect(notaDeLoQueSobra([{ nombre: "Ica", meta: 5, efectivas: 6 }])).toBe("1 efectiva de Ica pasa su meta y no cubre lo que falta en otras");
    expect(notaDeLoQueSobra([
      { nombre: "Lima", meta: 5, efectivas: 7 },
      { nombre: "Ica", meta: 5, efectivas: 6 },
    ])).toBe("3 efectivas de Lima e Ica pasan su meta y no cubren lo que falta en otras");
  });

  it("sin nada por encima de su meta no dice nada", () => {
    expect(notaDeLoQueSobra([{ nombre: "Lima", meta: 5, efectivas: 5 }, { nombre: "Ica", meta: null, efectivas: 9 }])).toBeNull();
  });
});
