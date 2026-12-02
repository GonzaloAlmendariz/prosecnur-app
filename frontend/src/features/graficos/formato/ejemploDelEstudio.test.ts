// Decisión del 2026-12-02 (no inventar datos): las láminas de ejemplo leen una pregunta real con sus porcentajes; sin
// casos no hay barras con cifras.
import { describe, expect, it } from "vitest";
import { barrasDesdeConteos, candidatasDeEjemplo, esDeUnaRespuesta } from "./ejemploDelEstudio";

describe("ejemplo del estudio", () => {
  it("los porcentajes salen de los conteos y la n es la de quienes respondieron", () => {
    const r = barrasDesdeConteos([{ etiqueta: "Sí", n: 3 }, { etiqueta: "No", n: 1 }]);
    expect(r?.n).toBe(4);
    expect(r?.barras).toEqual([{ etiqueta: "Sí", pct: 75 }, { etiqueta: "No", pct: 25 }]);
  });

  it("sin casos no hay barras", () => {
    expect(barrasDesdeConteos([{ etiqueta: "Sí", n: 0 }])).toBeNull();
    expect(barrasDesdeConteos([])).toBeNull();
  });

  it("primero las preguntas del informe; después las variables con opciones, sin repetir", () => {
    const vars = [
      { name: "p1", choices: [1, 2, 3] },
      { name: "abierta" },
      { name: "p2", choices: [1, 2], data_available: false },
      { name: "p3", choices: [1, 2] },
      { name: "razones", tipo: "select_multiple", choices: [1, 2, 3] },
      { name: "p4", source: "docentes", choices: [1, 2] },
    ];
    expect(candidatasDeEjemplo(["base$p9", "p1"], vars)).toEqual(["base$p9", "p1", "p3", "docentes$p4"]);
  });

  it("una de opción múltiple no sirve: sus conteos son menciones", () => {
    expect(esDeUnaRespuesta("select_multiple")).toBe(false);
    expect(esDeUnaRespuesta("select_one")).toBe(true);
    expect(esDeUnaRespuesta(undefined)).toBe(true);
  });
});
