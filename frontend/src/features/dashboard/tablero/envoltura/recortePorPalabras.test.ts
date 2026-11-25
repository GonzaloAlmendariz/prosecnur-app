/** El título del tablero en una línea (cabecera compacta, R18): recorte por palabras completas, sin palabra colgante. */
import { describe, expect, it } from "vitest";
import { recortePorPalabras } from "./recortePorPalabras";

const hasta = (n: number) => (t: string) => t.length <= n;

describe("recorte del título por palabras", () => {
  it("si cabe, entero", () => {
    expect(recortePorPalabras("Tablero de prueba", hasta(40))).toBe("Tablero de prueba");
  });
  it("si no, las palabras completas que caben, sin dejar una colgante", () => {
    expect(recortePorPalabras("Perfil del estudiante de Ciencias Sociales 2026", hasta(26))).toBe("Perfil del estudiante");
    expect(recortePorPalabras("Encuesta a estudiantes para la acreditación", hasta(27))).toBe("Encuesta a estudiantes");
  });
  it("nunca parte una palabra ni pone puntos suspensivos", () => {
    const r = recortePorPalabras("Percepción de personas refugiadas 2026", hasta(18));
    expect(r).toBe("Percepción");
    expect(r).not.toContain("…");
  });
  it("con una sola palabra que no cabe, esa palabra (la recorta la hoja)", () => {
    expect(recortePorPalabras("Supercalifragilístico", hasta(5))).toBe("Supercalifragilístico");
  });
});
