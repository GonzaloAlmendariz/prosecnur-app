/**
 * Alto mínimo por tipo (`altoMinimoDeTipo`, `capacidadDeTipos.ts`), con los casos medidos en el barrido 8 de los bloques
 * (2026-11-25, commit 4f7429b65, `qa/bloques-8-2026-11-25/`): ninguna celda del mínimo deja crecer el bloque por encima
 * de ella.
 */
import { describe, expect, it } from "vitest";
import { ALTO_DE_ESCALA, altoMinimoDeTipo, CAPACIDAD, pxDeFilas, tamanoMinimo, tipoQueSeDibuja } from "./capacidadDeTipos";

describe("alto mínimo por tipo", () => {
  it.each([
    // tipo, columnas, preguntas, filas mínimas
    ["mapa_resultado", 5, 0, 10],
    ["mapa_cobertura", 5, 0, 9],
    // Revisión de la guía (2026-12-08): con el Top Two Box y la leyenda en tres líneas, una pregunta en 4 columnas pide 5.
    ["escala", 4, 1, 5],
    ["escala", 4, 5, 7],
    ["escala", 4, 12, 12],
    ["escala", 6, 1, 4],
    ["escala", 6, 5, 5],
    ["escala", 6, 12, 9],
    ["escala", 12, 5, 5],
    ["barras", 4, 5, CAPACIDAD.barras.minAlto],
  ] as const)("%s en %i columnas con %i preguntas pide %i filas", (tipo, ancho, preguntas, filas) => {
    expect(altoMinimoDeTipo(tipo, ancho, { preguntas })).toBe(filas);
  });

  it("la escala de 5 preguntas medida cabe en su mínimo: 300 px en 4 columnas y 222 px en 6", () => {
    expect(pxDeFilas(altoMinimoDeTipo("escala", 4, { preguntas: 5 }))).toBeGreaterThanOrEqual(300);
    expect(pxDeFilas(altoMinimoDeTipo("escala", 6, { preguntas: 5 }))).toBeGreaterThanOrEqual(222);
    // En 4 por 3 y 6 por 3 (132 px) no cabía: crecía hasta unas 3 veces su celda.
    expect(pxDeFilas(3)).toBeLessThan(ALTO_DE_ESCALA.angosta.resto + 5 * ALTO_DE_ESCALA.angosta.porPregunta);
    expect(pxDeFilas(3)).toBeLessThan(ALTO_DE_ESCALA.ancha.resto + 5 * ALTO_DE_ESCALA.ancha.porPregunta);
  });

  it("el alto crece con las preguntas y nunca baja del mínimo de su capacidad", () => {
    for (const ancho of [4, 6]) {
      let antes = 0;
      for (let n = 1; n <= 12; n++) {
        const filas = altoMinimoDeTipo("escala", ancho, { preguntas: n });
        expect(filas).toBeGreaterThanOrEqual(antes);
        expect(filas).toBeGreaterThanOrEqual(CAPACIDAD.escala.minAlto);
        antes = filas;
      }
    }
    expect(altoMinimoDeTipo("escala", 4)).toBe(CAPACIDAD.escala.minAlto);
  });

  it("un mapa en 5 por 6, la celda del barrido, pasa a áreas ordenadas; en su mínimo se dibuja como mapa", () => {
    expect(tipoQueSeDibuja("mapa_resultado", { ancho: 5, alto: 6 }, {}).tipo).toBe("areas");
    expect(tipoQueSeDibuja("mapa_cobertura", { ancho: 5, alto: 6 }, {}).tipo).toBe("areas");
    expect(tipoQueSeDibuja("mapa_resultado", tamanoMinimo("mapa_resultado"), {}).tipo).toBe("mapa_resultado");
    expect(tipoQueSeDibuja("mapa_cobertura", tamanoMinimo("mapa_cobertura"), {}).tipo).toBe("mapa_cobertura");
  });
});
