import { describe, expect, it } from "vitest";
import { normalizarResultado } from "./normalizar";
import { FORMATO_DE_PARTIDA, conFormato, leerFormato, ordenDePartida, ordenarCeldas, reglaValida, tonoCondicional } from "./formatoBloque";
import type { Celda } from "./tipos";

const celda = (codigo: string, etiqueta: string, valor: number | null, n: number | null, estado = "publicable"): Celda => ({
  codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor, n, denominador: 100, estado: estado as Celda["estado"], estado_crudo: null, valor_total: null, diferencia: null,
});

describe("formato de un bloque", () => {
  it("sin formato da los valores de partida y lee lo que dejó E2 y el fixture", () => {
    expect(leerFormato({})).toEqual(FORMATO_DE_PARTIDA);
    expect(leerFormato({ decimales: 0 }).decimales).toBe(0);
    // Fixture documento-v1-completo: formato.decimales, mostrar y condicional con `desde`.
    const f = leerFormato({ orden: "cuestionario", formato: { decimales: 1, mostrar: "porcentaje", condicional: { desde: 0.5, color: "#1F4E8C" } } });
    expect(f.condicional).toEqual({ bajoHasta: null, altoDesde: 0.5 });
    expect(leerFormato({ orden: "otro", formato: { etiquetas: "x", decimales: 9 } })).toMatchObject({ orden: "cuestionario", etiquetas: "porcentaje", decimales: 3 });
  });

  it("guardar quita lo que vuelve a la partida y pasa los decimales sueltos a formato", () => {
    const a = conFormato({ titulo: "Sexo", decimales: 0 }, { orden: "mayor", primeras: 5, referencia: { valor: 0.6, rotulo: "Meta" } });
    expect(a).toEqual({ titulo: "Sexo", orden: "mayor", primeras: 5, formato: { decimales: 0, referencia: { valor: 0.6, rotulo: "Meta" } } });
    expect(conFormato(a, { decimales: 1, orden: "cuestionario", primeras: null, referencia: null })).toEqual({ titulo: "Sexo" });
    expect(conFormato({}, { condicional: { bajoHasta: 0.2, altoDesde: 0.75 } }).formato).toEqual({ condicional: { bajo_hasta: 0.2, alto_desde: 0.75 } });
    expect(leerFormato(conFormato({}, { etiquetas: "ambos" })).etiquetas).toBe("ambos");
  });

  it("ordena lo publicado, estable, con lo que no tiene cifra al final", () => {
    const cs = [celda("1", "Radio", 0.05, 26), celda("2", "Amigos", 0.18, 101), celda("3", "Otros", null, null, "suprimida"), celda("4", "Televisión", 0.27, 152)];
    expect(ordenarCeldas(cs, "mayor").map((c) => c.codigo)).toEqual(["4", "2", "1", "3"]);
    expect(ordenarCeldas(cs, "menor").map((c) => c.codigo)).toEqual(["1", "2", "4", "3"]);
    expect(ordenarCeldas(cs, "alfabetico").map((c) => c.etiqueta)).toEqual(["Amigos", "Otros", "Radio", "Televisión"]);
    expect(ordenarCeldas(cs, "cuestionario")).toEqual(cs);
    // En conteos (base de 5 a 29) se ordena por casos, nunca por un valor que no se publica.
    const conteos = [celda("1", "A", null, 3, "base_insuficiente"), celda("2", "B", null, 9, "base_insuficiente")];
    expect(ordenarCeldas(conteos, "mayor", true).map((c) => c.codigo)).toEqual(["2", "1"]);
  });

  it("color por valor en tres tramos sobre la cifra publicada", () => {
    const r = { bajoHasta: 0.2, altoDesde: 0.75 };
    expect(tonoCondicional(0.1, r)).toBe("bajo");
    expect(tonoCondicional(0.2, r)).toBe("bajo");
    expect(tonoCondicional(0.5, r)).toBe("medio");
    expect(tonoCondicional(0.8, r)).toBe("alto");
    expect(tonoCondicional(null, r)).toBeNull();
    expect(tonoCondicional(0.5, null)).toBeNull();
    expect(reglaValida({ bajoHasta: 0.8, altoDesde: 0.5 })).toBe(false);
  });
});

describe("resultado de E3 en el normalizador (campos aditivos)", () => {
  it("lee grupos con sus códigos, el total de comparación y los códigos del promedio", () => {
    const r = normalizarResultado({
      medida: "frecuencia", variables: ["A7_trust"], cruce: null, corte: [{ variable: "M3_edu", codigo: "3" }], ponderado: false, escala: "proporcion",
      orden_filas: "cuestionario", proporciones_suman_uno: true, base: 81, avisos: [],
      celdas: [{ codigo: "1", etiqueta: "Totalmente en desacuerdo", segmento_codigo: null, segmento_etiqueta: null, valor: 0.2346, n: 19, denominador: 81, estado: "publicable", valor_total: 0.1652, diferencia: 0.0693 }],
      grupos: [{ codigo: "favorable", etiqueta: "De acuerdo", segmento_codigo: null, segmento_etiqueta: null, valor: 0.1728, n: 14, denominador: 81, estado: "publicable", codigos: ["4", "5"], valor_total: 0.1832, diferencia: -0.0103 }],
      total: { medida: "frecuencia", variables: ["A7_trust"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 1283, avisos: [], celdas: [] },
    });
    expect(r?.grupos[0]).toMatchObject({ codigo: "favorable", codigos: ["4", "5"], valor: 0.1728, diferencia: -0.0103 });
    expect(r?.total?.base).toBe(1283);
    expect(r?.celdas[0].valor_total).toBe(0.1652);
    const sinE3 = normalizarResultado({ medida: "conteo", variables: [], cruce: null, corte: [], ponderado: false, escala: "conteo", orden_filas: "cuestionario", proporciones_suman_uno: null, base: 5, avisos: [], celdas: [] });
    expect(sinE3).toMatchObject({ grupos: [], total: null, codigos: [] });
  });
});

describe("orden de partida: la regla de Gráficos y Analítica", () => {
  const lista = (escala: boolean, n: number, extra: { ordinal?: boolean; noSustantivas?: string[] } = {}) => ({ escala, opciones: Array.from({ length: n }, (_, i) => String(i + 1)), ...extra });

  it("una nominal va de mayor a menor, sea larga o corta", () => {
    expect(ordenDePartida(lista(false, 27))).toBe("mayor");
    expect(ordenDePartida(lista(false, 8))).toBe("mayor");
    expect(ordenDePartida(lista(false, 3))).toBe("mayor");
  });

  it("una escala, una lista ordinal, una de Sí o No o una sin datos de su lista conservan el orden del formulario", () => {
    expect(ordenDePartida(lista(true, 11))).toBe("cuestionario");
    expect(ordenDePartida(lista(false, 5, { ordinal: true }))).toBe("cuestionario");
    expect(ordenDePartida(lista(false, 2))).toBe("cuestionario");
    // Sí, No y "No sabe": dos sustantivas.
    expect(ordenDePartida(lista(false, 3, { noSustantivas: ["3"] }))).toBe("cuestionario");
    expect(ordenDePartida(undefined)).toBe("cuestionario");
  });

  it("el orden que guarda el bloque manda; sin él, el de partida", () => {
    expect(leerFormato({}, "mayor").orden).toBe("mayor");
    expect(leerFormato({ orden: "alfabetico" }, "mayor").orden).toBe("alfabetico");
    expect(leerFormato({}).orden).toBe("cuestionario");
  });

  it("elegir el del cuestionario donde la partida es de mayor a menor se guarda; volver a la partida lo quita", () => {
    const a = conFormato({}, { orden: "cuestionario" }, "mayor");
    expect(a).toEqual({ orden: "cuestionario" });
    expect(leerFormato(a, "mayor").orden).toBe("cuestionario");
    expect(conFormato(a, { orden: "mayor" }, "mayor")).toEqual({});
  });
});
