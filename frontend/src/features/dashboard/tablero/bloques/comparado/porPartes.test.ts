/**
 * Lo pedido por partes (tanda 6): qué grupos se piden, cómo se juntan sus cargas y cómo se ordenan sus cifras para las
 * formas que leen un cruce, sin calcular ninguna. Y la forma de cada tipo y la rejilla de los paneles.
 */
import { describe, expect, it } from "vitest";

import type { Bloque, Celda, Resultado, TerritorioDelResultado } from "../../modelo/tipos";
import { formaPorPartes, type ListoPorPartes } from "./formaPorPartes";
import { rejillaDePaneles, tramoComun } from "./paneles";
import { cargaJunta, comoCruce, gruposConSuResultado, gruposQueSePiden, territorioComoCruce, textoDeLaCausa, textoDeLaSustitucion, type PedidoPorPartes } from "./porPartes";

const celda = (codigo: string | null, valor: number, denominador: number | null = 100): Celda => ({ codigo, etiqueta: codigo ?? "", segmento_codigo: null, segmento_etiqueta: null, valor, n: 10, denominador, estado: "publicable", estado_crudo: null, valor_total: null, diferencia: null });
const res = (base: number | null, celdas: Celda[] = [], extra: Partial<Resultado> = {}): Resultado => ({ medida: "frecuencia", variables: ["P"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base, avisos: [], celdas, partes: [], grupos: [], total: null, codigos: [], ...extra });
const pedido = (claves: string[], extra: Partial<PedidoPorPartes> = {}): PedidoPorPartes => ({ via: "grupos", comparar: "SEXO", partes: claves.map((c) => ({ clave: c, etiqueta: `G${c}`, lugar: { grupo: "g", bloque: `b@${c}` } })), sinCasos: [], fuera: 0, conCasos: claves.length, ...extra });

describe("grupos que se piden", () => {
  it("con más de 12, los 12 de mayor base en el orden del cuestionario; los sin casos se nombran", () => {
    const g = Array.from({ length: 16 }, (_, i) => ({ codigo: String(i + 1), etiqueta: `B${i + 1}`, n: i === 3 ? 0 : 50 + ((i * 7) % 16) }));
    const x = gruposQueSePiden(g);
    expect(x.conCasos).toBe(15);
    expect(x.elegidos).toHaveLength(12);
    // En el orden del cuestionario, nunca por su cifra.
    expect(x.elegidos.map((e) => Number(e.codigo))).toEqual([...x.elegidos.map((e) => Number(e.codigo))].sort((a, b) => a - b));
    const fuera = g.filter((e) => e.n > 0 && !x.elegidos.some((y) => y.codigo === e.codigo));
    expect(Math.max(...fuera.map((e) => e.n))).toBeLessThanOrEqual(Math.min(...g.filter((e) => x.elegidos.some((y) => y.codigo === e.codigo)).map((e) => e.n)));
    expect(x.sinCasos).toEqual([{ codigo: "4", etiqueta: "B4", base: 0 }]);
    // Los que elige el lector en "Ver como": solo esos se piden; todos quedan nombrados con su base.
    const pedidos = gruposQueSePiden(g, ["2", "5", "16"]);
    expect(pedidos.elegidos.map((e) => e.codigo)).toEqual(["2", "5", "16"]);
    expect(pedidos.todos).toHaveLength(16);
    expect(pedidos.todos[3]).toEqual({ codigo: "4", etiqueta: "B4", base: 0 });
  });
});

describe("carga junta", () => {
  it("cargando mientras falte una; el error de una es el de todo; con todas, sus partes por clave", () => {
    expect(cargaJunta([{ clave: "1", carga: { estado: "listo", resultado: res(5) } }, { clave: "2", carga: undefined }])).toEqual({ estado: "cargando" });
    expect(cargaJunta([{ clave: "1", carga: { estado: "listo", resultado: res(5) } }, { clave: "2", carga: { estado: "error", mensaje: "x" } }])).toEqual({ estado: "error", mensaje: "x" });
    const j = cargaJunta([{ clave: "1", carga: { estado: "listo", resultado: res(5) } }, { clave: "2", carga: { estado: "listo", resultado: res(7) } }]);
    expect(j.estado === "listo" ? j.resultado?.partes.map((p) => [p.clave, p.resultado.base]) : null).toEqual([["1", 5], ["2", 7]]);
  });

  it("un grupo con base cero pasa a los sin casos; uno bajo el mínimo va con trama", () => {
    const junta = res(0, [], { partes: [{ clave: "1", resultado: res(0) }, { clave: "2", resultado: res(12) }, { clave: "3", resultado: res(400) }] });
    const { grupos, sinCasos } = gruposConSuResultado(junta, pedido(["1", "2", "3"]), { insuficiente: 30 });
    expect(sinCasos.map((s) => s.codigo)).toEqual(["1"]);
    expect(grupos.map((g) => [g.codigo, g.base, g.chica])).toEqual([["2", 12, true], ["3", 400, false]]);
  });
});

describe("las cifras de cada grupo, juntas como cruce", () => {
  it("cada celda conserva su valor y lleva el grupo como segmento, con la base del grupo", () => {
    const junta = res(0, [], { partes: [{ clave: "1", resultado: res(40, [celda(null, 3.4, null)], { medida: "media", escala: "media" }) }, { clave: "2", resultado: res(60, [celda(null, 3.9, null)], { medida: "media", escala: "media" }) }] });
    const { grupos } = gruposConSuResultado(junta, pedido(["1", "2"]), { insuficiente: 30 });
    const r = comoCruce(grupos, "SEXO", 100);
    expect(r?.cruce).toBe("SEXO");
    expect(r?.medida).toBe("media");
    expect(r?.celdas.map((c) => [c.segmento_codigo, c.valor, c.denominador])).toEqual([["1", 3.4, 40], ["2", 3.9, 60]]);
  });

  it("las áreas del mapa de cada grupo, por código, como un cruce de la pregunta territorial; el Total como su frecuencia", () => {
    const t = (v: number): TerritorioDelResultado => ({ variable: "DIST", nivel: "distrito", cifra: { tipo: "codigo", codigo: "1" }, areas: [{ codigo: "a1", etiqueta: "Norte", ubigeo: "150101", valor: v, n: null, base: 80, estado: "publicable", base_pequena: false, centro: null }], sin_area: [] });
    const junta = res(0, [], { partes: [{ clave: "1", resultado: res(80, [], { territorio: t(0.4) }) }] });
    const { grupos } = gruposConSuResultado(junta, pedido(["1"], { via: "mapas" }), { insuficiente: 30 });
    const x = territorioComoCruce(grupos, res(200, [], { territorio: t(0.5) }), "SEXO");
    expect(x?.total.celdas.map((c) => [c.codigo, c.valor])).toEqual([["a1", 0.5]]);
    expect(x?.r.celdas.map((c) => [c.codigo, c.segmento_codigo, c.valor])).toEqual([["a1", "1", 0.4]]);
    expect(territorioComoCruce(grupos, res(200), "SEXO")).toBeNull();
  });
});

describe("textos de la comparación por partes", () => {
  const rot = (v: string) => ({ SEXO: "Sexo", EDU: "Nivel educativo" })[v] ?? "esa pregunta";
  it("cada causa dice por qué, con el nombre de la pregunta; la sustitución nunca es silenciosa", () => {
    expect(textoDeLaCausa({ tipo: "filtro" }, rot)).toBe("Sin comparar: con el filtro puesto no cabe otra pregunta.");
    expect(textoDeLaCausa({ tipo: "un_grupo", grupo: "Sí" }, rot)).toBe("Sin comparar: solo hay casos en Sí.");
    expect(textoDeLaCausa({ tipo: "mapa_sin_declarar", variable: "SEXO" }, rot)).toBe("Sin comparar: declara Sexo como filtro en Datos para comparar el mapa.");
    expect(textoDeLaCausa({ tipo: "mapa_tope", maximo: 3 }, rot)).toBe("Sin comparar: un mapa se compara con hasta 3 grupos.");
    expect(textoDeLaSustitucion({ antes: "EDU", ahora: "SEXO" }, rot)).toBe("Partido por Sexo en lugar de Nivel educativo. Porcentaje de cada grupo.");
  });
});

describe("paneles", () => {
  it("2 y 3 lado a lado; 4 en una fila si el lugar es ancho y en 2 x 2 si no; 5 o 6 en 3 x 2; 7 en 4 x 2", () => {
    expect(rejillaDePaneles(2, 548)).toEqual({ columnas: 2, filas: 1 });
    expect(rejillaDePaneles(3, 1136)).toEqual({ columnas: 3, filas: 1 });
    expect(rejillaDePaneles(4, 1136)).toEqual({ columnas: 4, filas: 1 });
    expect(rejillaDePaneles(4, 909)).toEqual({ columnas: 2, filas: 2 });
    expect(rejillaDePaneles(6, 1136)).toEqual({ columnas: 3, filas: 2 });
    expect(rejillaDePaneles(7, 1136)).toEqual({ columnas: 4, filas: 2 });
  });
  it("el tramo común: el de la escala, o de 0 al mayor de todos los paneles", () => {
    expect(tramoComun([0.2, 0.9], { min: 0, max: 1 })).toEqual({ lo: 0, hi: 1 });
    expect(tramoComun([12, 40, 7], null)).toEqual({ lo: 0, hi: 40 });
  });
});

describe("la forma de lo pedido por partes", () => {
  const bloque = (tipo: Bloque["tipo"], variables: string[], cruce: string | null = "EJE"): Bloque => ({ id: "b", tipo, posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: { medida: "frecuencia", variables, cruce, cortes: true, filtro: null, items: [], comparar_total: false, base_datos: null }, aspecto: { codigo: "1" }, interaccion: {}, animacion: {} });
  const cruceDeEje = (k: number) => res(100, Array.from({ length: k }, (_, i) => ({ ...celda("1", 0.4), segmento_codigo: `e${i}`, segmento_etiqueta: `E${i}` })));
  const listo = (g: number, series: number, k: number): ListoPorPartes => {
    const conPartes = (base: number) => res(base, [], { partes: Array.from({ length: series }, (_, s) => ({ clave: `Q${s}`, resultado: cruceDeEje(k) })) });
    return { pedido: pedido(Array.from({ length: g }, (_, i) => String(i + 1))), junta: res(0), grupos: Array.from({ length: g }, (_, i) => ({ codigo: String(i + 1), etiqueta: `G${i + 1}`, base: 200, chica: false, r: conPartes(200) })), sinCasos: [], total: conPartes(1000) };
  };
  const foco = { w: 1136, h: 464 };
  it("líneas: superpuestas con una serie y hasta 5 grupos, mapa de calor con más, paneles con varias series", () => {
    expect(formaPorPartes(bloque("lineas", ["Q0"]), listo(2, 1, 5), foco)?.dibujo).toBe("superpuestas");
    expect(formaPorPartes(bloque("lineas", ["Q0"]), listo(8, 1, 5), foco)?.dibujo).toMatch(/^calor/);
    expect(formaPorPartes(bloque("lineas", ["Q0", "Q1", "Q2"]), listo(3, 3, 5), foco)?.dibujo).toBe("paneles");
    expect(formaPorPartes(bloque("lineas", ["Q0", "Q1", "Q2"]), listo(8, 3, 5), foco)).toMatchObject({ dibujo: null, motivo: "Hasta 6 grupos." });
  });
  it("dispersión: puntos unidos con 2 grupos y hasta 12 categorías; paneles con 3 a 6", () => {
    expect(formaPorPartes(bloque("dispersion", ["Q0", "Q1"]), listo(2, 2, 8), foco)?.dibujo).toBe("emparejados");
    expect(formaPorPartes(bloque("dispersion", ["Q0", "Q1"]), listo(4, 2, 8), foco)?.dibujo).toBe("paneles");
  });
  it("un cruce pedido grupo por grupo se dibuja en paneles", () => {
    expect(formaPorPartes(bloque("cruce", ["Q0"]), listo(2, 1, 4), foco)).toMatchObject({ dibujo: "paneles", enLaApp: true, motivo: null });
    // Aunque con esos grupos la regla diga sustitución: si se pidió grupo por grupo, se dibuja en paneles.
    expect(formaPorPartes(bloque("cruce", ["Q0"]), listo(4, 1, 4), foco)).toMatchObject({ dibujo: "paneles", enLaApp: true });
  });
});
