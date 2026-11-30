// @vitest-environment happy-dom
import { act } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { causaCortaDeFila, notaDeConteo } from "../../bloques/causas";
import { formatoPorcentaje } from "../../modelo/formato";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Celda, MinimoCasos, Resultado } from "../../modelo/tipos";
import { conDetalle, contenidoDelDetalle, DETALLE_DE_PARTIDA, DetallePuntero, leerDetalle } from "./DetallePuntero";

const minimo: MinimoCasos = { suprimir: 5, insuficiente: 30 };
const celda = (extra: Partial<Celda> = {}): Celda => ({
  codigo: "2", etiqueta: "Televisión", segmento_codigo: null, segmento_etiqueta: null,
  valor: 0.239, n: 72, denominador: 301, estado: "publicable", estado_crudo: null, valor_total: 0.271, diferencia: -0.032, ...extra,
});
const resultado = (o: Record<string, unknown> = {}): Resultado => {
  const r = normalizarResultado({
    medida: "frecuencia", variables: ["medio"], cruce: null, corte: [{ variable: "sexo", codigo: "2" }], ponderado: false,
    escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 301, avisos: [], celdas: [], ...o,
  });
  if (!r) throw new Error("resultado vacío");
  return r;
};

describe("detalle del puntero", () => {
  it("lee lo elegido y siempre deja algo que mostrar", () => {
    expect(leerDetalle({})).toEqual(DETALLE_DE_PARTIDA);
    const sinBase = conDetalle({}, "base", false);
    expect(leerDetalle(sinBase).base).toBe(false);
    // Volver al de partida no deja la clave escrita.
    expect(conDetalle(sinBase, "base", true)).toEqual({});
    let a = {};
    for (const k of ["valor", "base", "total", "diferencia"] as const) a = conDetalle(a, k, false);
    expect(leerDetalle(a).valor).toBe(true);
  });

  it("con un filtro dice valor, casos, base, total y diferencia", () => {
    const c = contenidoDelDetalle(celda(), DETALLE_DE_PARTIDA, { resultado: resultado(), conFiltro: true, minimo, mostrarCasos: true });
    expect(c).toEqual({
      titulo: "Televisión",
      cifra: formatoPorcentaje(0.239),
      casos: "72 casos",
      filas: [["Base", "301 casos"], ["Total del estudio", formatoPorcentaje(0.271)], ["Frente al total", "−3.2 puntos"]],
      oculta: null,
      nota: null,
    });
    // Sin filtro, el total y la diferencia no tienen sentido.
    expect(contenidoDelDetalle(celda(), DETALLE_DE_PARTIDA, { resultado: resultado({ corte: [] }), conFiltro: false, minimo, mostrarCasos: true }).filas).toEqual([["Base", "301 casos"]]);
  });

  it("en un cruce la base es la del grupo de la celda, no la del resultado entero", () => {
    const mujer = celda({ segmento_codigo: "1", segmento_etiqueta: "Mujer", denominador: 216 });
    const c = contenidoDelDetalle(mujer, DETALLE_DE_PARTIDA, { resultado: resultado({ corte: [], base: 400 }), conFiltro: false, minimo, mostrarCasos: true });
    expect(c.filas).toEqual([["Base", "216 casos"]]);
  });

  it("sin mostrar_casos el detalle no da casos por opción", () => {
    const c = contenidoDelDetalle(celda(), DETALLE_DE_PARTIDA, { resultado: resultado(), conFiltro: true, minimo, mostrarCasos: false });
    expect(c.cifra).toBe(formatoPorcentaje(0.239));
    expect(c.casos).toBeNull();
  });

  it("los campos apagados no salen", () => {
    const campos = { valor: true, base: false, total: true, diferencia: false };
    const c = contenidoDelDetalle(celda(), campos, { resultado: resultado(), conFiltro: true, minimo, mostrarCasos: true });
    expect(c.filas).toEqual([["Total del estudio", formatoPorcentaje(0.271)]]);
  });

  it("una cifra suprimida nunca aparece y su causa es la misma del bloque", () => {
    const r = resultado();
    const oculta = celda({ estado: "suprimida", valor: null, n: null, denominador: null });
    const c = contenidoDelDetalle(oculta, DETALLE_DE_PARTIDA, { resultado: r, conFiltro: true, minimo, mostrarCasos: true });
    expect(c.cifra).toBeNull();
    expect(c.casos).toBeNull();
    expect(c.filas).toEqual([]);
    expect(c.oculta).toBe(causaCortaDeFila(oculta, r, minimo));
  });

  it("con base insuficiente muestra los casos, sin porcentaje", () => {
    const r = resultado({ base: 18 });
    const c = contenidoDelDetalle(celda({ estado: "base_insuficiente", valor: null, n: 7, denominador: 18 }), DETALLE_DE_PARTIDA, { resultado: r, conFiltro: true, minimo, mostrarCasos: true });
    expect(c.cifra).toBeNull();
    expect(c.casos).toBe("7 casos");
    expect(c.nota).toBe(notaDeConteo(minimo));
    expect(c.filas).toEqual([["Base", "18 casos"]]);
  });

  it("se dibuja con rol tooltip, sin diálogo", () => {
    const host = document.createElement("div");
    const root = createRoot(host);
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    const c = contenidoDelDetalle(celda(), DETALLE_DE_PARTIDA, { resultado: resultado(), conFiltro: true, minimo, mostrarCasos: true });
    act(() => root.render(<DetallePuntero contenido={c} id="d1" />));
    expect(host.querySelector("[role='tooltip']")?.id).toBe("d1");
    expect(host.querySelector("[role='dialog']")).toBeNull();
    expect(host.textContent).toContain("Frente al total");
    act(() => root.unmount());
  });
});
