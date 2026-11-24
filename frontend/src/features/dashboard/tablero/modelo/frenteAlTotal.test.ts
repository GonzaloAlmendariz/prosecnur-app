/** "Frente al total": qué gráficos marcan la raya, por qué no los demás y que solo se pide en una copia del tablero. */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { rotuloPropioDelFiltro } from "./bases";
import { conComparar, conFiltro, escenaEnVivo, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo, type EstadoEnVivo } from "./consultasEnVivo";
import { CAUSA_SIN_FILTRO_TOTAL, CAUSA_TOTAL_COMPARADO, CAUSA_TOTAL_DONA, CAUSA_TOTAL_TIPO, causaSinTotal, hayFiltroEnLaEscena, pedirConTotal, totalesDeLaEscena } from "./frenteAlTotal";
import type { Escena } from "./tipos";

const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO_VIVO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO_VIVO, recorrido: TABLERO_VIVO.recorridos[0], activa: null, preguntas, nombreDe: (b) => b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const causas = (id: string, vivo: EstadoEnVivo) => totalesDeLaEscena(ctx, escenaEnVivo(ctx, escena(id), vivo)).map((t) => [t.bloque, t.causa]);
const MUJER = { variable: "E_sex", codigo: "2" };

describe("frente al total", () => {
  it("sin filtro no hay con qué comparar; con filtro, las barras marcan el total y la dona no", () => {
    expect(causas("s-vivienda", SIN_VIVO)).toEqual([["b_viv", CAUSA_SIN_FILTRO_TOTAL], ["b_lab", CAUSA_SIN_FILTRO_TOTAL]]);
    expect(causas("s-vivienda", conFiltro(SIN_VIVO, MUJER))).toEqual([["b_viv", CAUSA_TOTAL_DONA], ["b_lab", null]]);
  });
  it("comparado por grupos, no; un filtro sobre la propia pregunta no parte la cifra", () => {
    expect(causas("s-laboral", conComparar(conFiltro(SIN_VIVO, MUJER), "E_niv"))).toEqual([["b_lab", CAUSA_TOTAL_COMPARADO]]);
    expect(causas("s-laboral", conFiltro(SIN_VIVO, { variable: "L_sit", codigo: "1" }))).toEqual([["b_lab", CAUSA_SIN_FILTRO_TOTAL]]);
  });
  it("escala y cruce no marcan el total; el filtro del guion cuenta", () => {
    for (const tipo of ["escala", "cruce"] as const) expect(causaSinTotal({ tipo, consulta: null }, { comparado: false, conFiltro: true })).toBe(CAUSA_TOTAL_TIPO);
    expect(causas("s-puerto", SIN_VIVO)).toEqual([["b_lab", null]]);
    expect(hayFiltroEnLaEscena(ctx, { escena: escena("s-puerto"), recorrido: ctx.recorrido })).toBe(true);
    expect(hayFiltroEnLaEscena(ctx, { escena: escena("s-laboral"), recorrido: ctx.recorrido })).toBe(false);
  });
  it("se pide en una copia: el documento no cambia y sin gráficos que lo marquen es el mismo", () => {
    const antes = JSON.stringify(TABLERO_VIVO);
    const p = pedirConTotal(TABLERO_VIVO, ctx.recorrido, new Set(["b_lab"]));
    const pide = (t: typeof TABLERO_VIVO) => t.paginas.flatMap((x) => x.bloques).filter((b) => b.consulta?.comparar_total).map((b) => b.id);
    expect(pide(p.tablero)).toEqual(["b_lab"]);
    expect(JSON.stringify(TABLERO_VIVO)).toBe(antes);
    expect(pedirConTotal(TABLERO_VIVO, ctx.recorrido, new Set()).tablero).toBe(TABLERO_VIVO);
  });
});
