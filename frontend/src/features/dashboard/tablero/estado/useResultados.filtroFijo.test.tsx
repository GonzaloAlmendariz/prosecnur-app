// @vitest-environment happy-dom
//
// El filtro fijo de la página en una consulta suelta. Un bloque guardado tal cual va por su id y R
// le suma el filtro fijo de su página; una consulta suelta no tiene página en el motor
// (`.tablero_resolver_consultas` llama a `.tablero_resolver_consulta` sin `filtro_pagina`), así que
// ese filtro tiene que viajar en el corte o la cifra sale sin él, distinta de la del tablero guardado.
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";

import type { PedidoResolver } from "../../../../api/dashboardTablero";
import { tableroVacio } from "../modelo/normalizar";
import type { Bloque, Consulta, Pagina, RespuestaResolver, Tablero } from "../modelo/tipos";
import { olvidarResultados, useResultados } from "./useResultados";

const consulta = (variable: string, filtro: Consulta["filtro"] = null): Consulta => ({
  medida: "frecuencia", variables: [variable], cruce: null, cortes: true, filtro, items: [], comparar_total: false, base_datos: null,
});
const bloque = (id: string, c: Consulta): Bloque => ({
  id, tipo: "barras", posicion: { col: 0, fila: 0, ancho: 3, alto: 3 }, consulta: c, aspecto: {}, interaccion: {}, animacion: {},
});
const FIJO = { variable: "sede", codigo: "1" };
const pagina = (bloques: Bloque[]): Pagina => ({ id: "p1", nombre: "Panorama", icono: "", base_datos: null, filtro: FIJO, bloques });
const conPagina = (p: Pagina): Tablero => ({ ...tableroVacio(), revision: 3, paginas: [p] });

function pedidosDe(p: Pagina, guardado: Tablero | null, filtro: { variable: string; codigo: string }[] = []): PedidoResolver[] {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  olvidarResultados();
  const pedidos: PedidoResolver[] = [];
  const resolver = (pedido: PedidoResolver): Promise<RespuestaResolver> => {
    pedidos.push(pedido);
    return new Promise(() => undefined);
  };
  function Sonda() {
    useResultados(p, guardado, filtro, null, resolver);
    return null;
  }
  const host = document.createElement("div");
  const root = createRoot(host);
  act(() => root.render(<Sonda />));
  act(() => root.unmount());
  return pedidos;
}

describe("filtro fijo de la página en una consulta suelta", () => {
  it("una consulta suelta lleva el filtro fijo de su página en el corte", () => {
    const pedidos = pedidosDe(pagina([bloque("b1", consulta("p1"))]), null);
    expect(pedidos).toEqual([{ consultas: { b1: consulta("p1") }, corte: [FIJO], errores_por_bloque: true }]);
  });

  it("con un filtro del lector, el fijo va primero y el del lector después", () => {
    const lector = { variable: "sexo", codigo: "2" };
    const pedidos = pedidosDe(pagina([bloque("b1", consulta("p1"))]), null, [lector]);
    expect(pedidos).toEqual([{ consultas: { b1: consulta("p1") }, corte: [FIJO, lector], errores_por_bloque: true }]);
  });

  it("el filtro fijo del bloque no se repite en el corte: ya viaja dentro de su consulta", () => {
    const propio = { variable: "nivel", codigo: "3" };
    const pedidos = pedidosDe(pagina([bloque("b1", consulta("p1", propio))]), null);
    expect(pedidos).toEqual([{ consultas: { b1: consulta("p1", propio) }, corte: [FIJO], errores_por_bloque: true }]);
  });

  it("un bloque guardado tal cual va por su id sin el fijo en el corte: R lo suma", () => {
    const p = pagina([bloque("b1", consulta("p1"))]);
    expect(pedidosDe(p, conPagina(p))).toEqual([{ bloques: ["b1"], errores_por_bloque: true }]);
  });
});
