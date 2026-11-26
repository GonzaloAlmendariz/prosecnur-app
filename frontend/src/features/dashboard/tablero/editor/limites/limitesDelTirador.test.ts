/** El tirador de tamaño con los límites de la tabla de capacidad: se detiene, dice por qué o pasa a la alternativa. */
import { describe, expect, it } from "vitest";

import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import { altoMinimoDeResumen, altoMinimoDeTipo, CAPACIDAD, CAPACIDAD_DE_RESUMENES, tamanoMinimo } from "../../modelo/capacidadDeTipos";
import { CATALOGO } from "../../modelo/catalogo";
import type { Bloque, TipoBloque } from "../../modelo/tipos";
import { CAUSA_ALTO_DE_PREGUNTAS, cantidadesDelResumen, textoDeAlternativa, tiradorConLimites } from "./limitesDelTirador";

const bloque = (tipo: TipoBloque, ancho: number, alto: number, col = 0, fila = 0): Pick<Bloque, "tipo" | "posicion"> => ({ tipo, posicion: { col, fila, ancho, alto } });

describe("tirador de tamaño", () => {
  it("mientras el tamaño cabe, el gesto pasa tal cual y no hay pista", () => {
    expect(tiradorConLimites(bloque("barras", 6, 8), "se", -2, -3)).toEqual({ dc: -2, df: -3, alternativa: null, pista: null });
  });

  it("se detiene en el mínimo de la tabla, no en el del catálogo, y dice la frase de la tabla", () => {
    // Líneas: el catálogo deja 4 columnas; la tabla pide 5.
    expect(CATALOGO.lineas.minAncho).toBeLessThan(tamanoMinimo("lineas").ancho);
    const r = tiradorConLimites(bloque("lineas", 8, 7), "e", -6, 0);
    expect(8 + r.dc).toBe(tamanoMinimo("lineas").ancho);
    expect(r).toMatchObject({ alternativa: null, pista: CAPACIDAD.lineas.causaDeTamano });
  });

  it("con el asa izquierda y la superior también se detiene en el mínimo", () => {
    const izquierda = tiradorConLimites(bloque("tabla", 8, 6, 2), "w", 7, 0);
    expect(8 - izquierda.dc).toBe(tamanoMinimo("tabla").ancho);
    const arriba = tiradorConLimites(bloque("tabla", 8, 6, 0, 4), "n", 0, 5);
    expect(6 - arriba.df).toBe(tamanoMinimo("tabla").alto);
    expect(arriba.pista).toBe(CAPACIDAD.tabla.causaDeTamano);
  });

  it("una dona pasa a barras más allá de su mínimo y se achica hasta el mínimo de las barras", () => {
    const m = tamanoMinimo("dona");
    const justo = tiradorConLimites(bloque("dona", 4, 8), "s", 0, m.alto - 8);
    expect(justo).toMatchObject({ alternativa: null, pista: null });
    const pasa = tiradorConLimites(bloque("dona", 4, 8), "s", 0, m.alto - 8 - 1);
    expect(pasa).toMatchObject({ alternativa: "barras", pista: "A este tamaño pasa a ser barras." });
    expect(8 + pasa.df).toBe(m.alto - 1);
    const lejos = tiradorConLimites(bloque("dona", 4, 8), "s", 0, -20);
    expect(lejos.alternativa).toBe("barras");
    expect(8 + lejos.df).toBe(tamanoMinimo("barras").alto);
  });

  it("solo cuenta el lado que mueve el asa: un bloque guardado por debajo de su mínimo no cambia solo", () => {
    // Una dona de 4 filas (menos que su mínimo) que se ensancha no pasa a barras ni crece en alto.
    expect(tiradorConLimites(bloque("dona", 4, 4), "e", 2, 0)).toEqual({ dc: 2, df: 0, alternativa: null, pista: null });
    // Y si se le alarga un poco, sigue siendo dona.
    expect(tiradorConLimites(bloque("dona", 4, 4), "s", 0, 1)).toMatchObject({ alternativa: null, pista: null });
  });

  it("la frase de la alternativa nombra el tipo como se escribe dentro de una frase", () => {
    expect(textoDeAlternativa("areas")).toBe("A este tamaño pasa a ser áreas ordenadas.");
    expect(textoDeAlternativa("escala")).toBe("A este tamaño pasa a ser escala.");
  });
});

describe("tirador de un gráfico de resumen", () => {
  it("una brecha entre grupos se detiene en su propio mínimo, con su frase y sin alternativa", () => {
    const c = CAPACIDAD_DE_RESUMENES.brecha;
    const brecha = { ...bloqueDePrueba("mapa_calor", { medida: "cruce", variables: ["A1", "A2"], cruce: "SEXO", brecha: true }), posicion: { col: 0, fila: 0, ancho: c.minAncho + 3, alto: c.minAlto + 2 } };
    const r = tiradorConLimites(brecha, "e", -10, 0);
    expect(brecha.posicion.ancho + r.dc).toBe(c.minAncho);
    expect(r).toMatchObject({ alternativa: null, pista: c.causaDeTamano });
    // Mientras cabe, pasa tal cual.
    expect(tiradorConLimites(brecha, "s", 0, -1)).toEqual({ dc: 0, df: -1, alternativa: null, pista: null });
  });
});

describe("tirador de un resumen que crece con lo que dibuja", () => {
  it("una brecha con muchas preguntas se detiene en el alto que piden sus filas, no en el de la tabla", () => {
    const variables = Array.from({ length: 10 }, (_, i) => `A${i + 1}`);
    const brecha = { ...bloqueDePrueba("mapa_calor", { medida: "cruce", variables, cruce: "SEXO", brecha: true }), posicion: { col: 0, fila: 0, ancho: 8, alto: 20 } };
    const minimo = altoMinimoDeResumen("brecha", { preguntas: variables.length });
    expect(minimo, "con 10 filas pide más que el mínimo de la tabla").toBeGreaterThan(CAPACIDAD_DE_RESUMENES.brecha.minAlto);
    const r = tiradorConLimites(brecha, "s", 0, -20);
    expect(brecha.posicion.alto + r.df).toBe(minimo);
    expect(r.pista).toBe(CAPACIDAD_DE_RESUMENES.brecha.causaDeTamano);
  });

  it("un panorama de una sola pregunta dice su tope al achicarse", () => {
    const panorama = { ...bloqueDePrueba("escala", { variables: ["A1"], panorama: { referencia: 60 } }), posicion: { col: 0, fila: 0, ancho: 12, alto: 8 } };
    const r = tiradorConLimites(panorama, "e", -11, 0);
    expect(r.pista).toBe(CAPACIDAD_DE_RESUMENES.panorama.topes.preguntas?.causa);
  });
});

describe("tirador de la línea por nivel, la cobertura y la escala", () => {
  it("la línea por nivel cuenta sus series y se detiene en el alto que piden", () => {
    const c = bloqueDePrueba("lineas", { medida: "cruce", variables: ["A1"], cruce: "curso", lineas_nivel: { series: ["a", "b", "c"] } }).consulta;
    expect(cantidadesDelResumen(c, {}).series).toBe(3);
    const minimo = altoMinimoDeResumen("lineas_nivel", { series: 3 });
    const b = { ...bloqueDePrueba("lineas", { medida: "cruce", variables: ["A1"], cruce: "curso", lineas_nivel: { series: ["a", "b", "c"] } }), posicion: { col: 0, fila: 0, ancho: 8, alto: 20 } };
    const r = tiradorConLimites(b, "s", 0, -20);
    expect(b.posicion.alto + r.df).toBe(minimo);
    expect(r.pista).toBe(CAPACIDAD_DE_RESUMENES.lineas_nivel.causaDeTamano);
  });

  it("la cobertura se detiene en su mínimo y sin cifras no inventa públicos", () => {
    const b = { ...bloqueDePrueba("barras", { medida: "conteo", variables: [], cobertura: true }), posicion: { col: 0, fila: 0, ancho: 8, alto: 14 } };
    const r = tiradorConLimites(b, "s", 0, -14, { grupos: 6 });
    expect(b.posicion.alto + r.df).toBe(altoMinimoDeResumen("cobertura", { grupos: 6 }));
    expect(r.pista).toBe(CAPACIDAD_DE_RESUMENES.cobertura.causaDeTamano);
  });

  it("una escala de varias preguntas se detiene en el alto que piden y dice la causa", () => {
    const variables = ["A1", "A2", "A3", "A4", "A5"];
    const b = { ...bloqueDePrueba("escala", { variables }), posicion: { col: 0, fila: 0, ancho: 4, alto: 10 } };
    const minimo = altoMinimoDeTipo("escala", 4, { preguntas: variables.length });
    expect(minimo).toBeGreaterThan(CAPACIDAD.escala.minAlto);
    const r = tiradorConLimites(b, "s", 0, -10);
    expect(b.posicion.alto + r.df).toBe(minimo);
    expect(r).toMatchObject({ alternativa: null, pista: CAUSA_ALTO_DE_PREGUNTAS });
    // Con una sola pregunta pide menos alto.
    const una = { ...bloqueDePrueba("escala", { variables: ["A1"] }), posicion: { col: 0, fila: 0, ancho: 4, alto: 10 } };
    expect(una.posicion.alto + tiradorConLimites(una, "s", 0, -10).df).toBe(altoMinimoDeTipo("escala", 4, { preguntas: 1 }));
    expect(altoMinimoDeTipo("escala", 4, { preguntas: 1 })).toBeLessThan(minimo);
  });
});
