import { describe, expect, it } from "vitest";

import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Consulta, Pagina, Tablero } from "../modelo/tipos";
import { claveDeResultado, cortesDePagina, loQueFalta, pedidoDePagina, resultadosDeRespuesta } from "./useResultados";

const consulta = (variable: string): Consulta => ({
  medida: "frecuencia", variables: [variable], cruce: null, cortes: true, filtro: null, items: [], comparar_total: false,
});
const bloque = (id: string, c: Consulta | null, col = 0): Bloque => ({
  id, tipo: c ? "barras" : "texto", posicion: { col, fila: 0, ancho: 3, alto: 3 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {},
});
const pagina = (bloques: Bloque[]): Pagina => ({ id: "p1", nombre: "Panorama", icono: "", filtro: null, bloques });
const conPagina = (p: Pagina, revision = 2): Tablero => ({ ...tableroVacio(), revision, paginas: [p] });

describe("qué pide una página y por dónde", () => {
  const guardada = pagina([bloque("b1", consulta("p1")), bloque("b2", consulta("p2"), 3), bloque("t1", null, 6)]);

  it("lo guardado tal cual va por id; lo nuevo o cambiado, como consulta suelta; el texto no pide nada", () => {
    const editada = pagina([
      bloque("b1", consulta("p1")),
      bloque("b2", consulta("p9"), 3),
      bloque("b3", consulta("p3"), 9),
      bloque("t1", null, 6),
    ]);
    expect(pedidoDePagina(editada, conPagina(guardada))).toEqual({
      bloques: ["b1"],
      consultas: { b2: consulta("p9"), b3: consulta("p3") },
    });
  });

  it("sin documento guardado todo va como consulta suelta", () => {
    expect(pedidoDePagina(guardada, null)).toEqual({ bloques: [], consultas: { b1: consulta("p1"), b2: consulta("p2") } });
  });

  it("cada bloque pide su corte: la barra de la pregunta filtrada pide el total y la que no responde, también", () => {
    const p = pagina([
      bloque("b1", consulta("p1")),
      bloque("b2", consulta("sexo"), 3),
      bloque("b3", { ...consulta("p3"), cortes: false }, 6),
    ]);
    const filtro = [{ variable: "sexo", codigo: "2" }];
    expect(cortesDePagina(p, filtro)).toEqual({ b1: filtro, b2: [], b3: [] });
  });

  it("la caché separa revisión y corte: guardar o filtrar pide de nuevo", () => {
    const pedido = pedidoDePagina(guardada, conPagina(guardada));
    const a = claveDeResultado("b1", pedido, 2, []);
    expect(claveDeResultado("b1", pedido, 3, [])).not.toBe(a);
    expect(claveDeResultado("b1", pedido, 2, [{ variable: "sexo", codigo: "2" }])).not.toBe(a);
    expect(claveDeResultado("b1", pedido, 2, [])).toBe(a);
  });

  it("pide solo lo que falta, un pedido por corte; con todo en caché no pide nada (R resolvería todo el documento)", () => {
    const pedido = pedidoDePagina(guardada, conPagina(guardada));
    const filtro = [{ variable: "zona", codigo: "2" }];
    const cortes = { b1: filtro, b2: [] };
    const enCache = new Set([claveDeResultado("b1", pedido, 2, filtro)]);
    expect(loQueFalta(pedido, 2, cortes, (c) => enCache.has(c))).toEqual([{ bloques: ["b2"] }]);
    enCache.delete(claveDeResultado("b1", pedido, 2, filtro));
    expect(loQueFalta(pedido, 2, cortes, (c) => enCache.has(c))).toEqual([
      { bloques: ["b1"], corte: filtro },
      { bloques: ["b2"] },
    ]);
    enCache.add(claveDeResultado("b1", pedido, 2, filtro)).add(claveDeResultado("b2", pedido, 2, []));
    expect(loQueFalta(pedido, 2, cortes, (c) => enCache.has(c))).toEqual([]);
    expect(loQueFalta({ bloques: [], consultas: {} }, 2, {}, () => false)).toEqual([]);
  });

  it("junta lo resuelto por id y lo resuelto como consulta suelta", () => {
    expect(resultadosDeRespuesta({ revision: 2, resultados: { b1: null }, consultas: {} })).toEqual({ b1: null });
  });
});
