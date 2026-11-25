/**
 * La línea de estado del foco, con las fichas reales del arnés en vivo: dice el filtro, la comparación y los grupos parciales
 * que el hilo y el título no dicen, y calla lo que ya está a la vista.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { escenaDelPaso } from "../escenas/escenaDelPaso";
import { rotuloPropioDelFiltro } from "../modelo/bases";
import { conComparar, conFiltro, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../modelo/consultasEnVivo";
import { PASO_DEL_GUION, type Condiciones, type Disposicion } from "../modelo/exploracion";
import type { Escena, Tablero } from "../modelo/tipos";
import { condicionesEnEfecto, estadoDelFoco, yaDicho } from "./estadoDelFoco";
import { modeloDeFichas } from "./fichas/modeloDeFichas";
import type { GrupoOfrecido } from "./fichas/modeloDeForma";

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO, recorrido: TABLERO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const FOCO_LAB: Disposicion = { tipo: "foco", clave: "u~b_lab" };
const fichas = (condiciones: Condiciones = SIN_VIVO, disposicion: Disposicion = FOCO_LAB, id = "s-vivienda") =>
  modeloDeFichas({ ctx, escena: escena(id), vista: escenaDelPaso(ctx, escena(id), { ...PASO_DEL_GUION, condiciones, disposicion }, 1) });
const MUJER = { variable: "E_sex", codigo: "2" };
const textos = (e: Parameters<typeof estadoDelFoco>[0]) => estadoDelFoco(e).map((d) => d.texto);
const grupos = (n: number): GrupoOfrecido[] => Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `Barrio ${i + 1}`, base: 40 + i }));

describe("lo que está puesto", () => {
  it("sin filtro ni comparación, nada", () => {
    expect(condicionesEnEfecto(fichas())).toEqual([]);
    expect(textos({ fichas: fichas(), oferta: null, dichos: ["Situación laboral"] })).toEqual([]);
  });
  it("los filtros en efecto y la pregunta de comparar, con las palabras de sus fichas", () => {
    const c = conComparar(conFiltro(SIN_VIVO, MUJER), "E_niv");
    expect(condicionesEnEfecto(fichas(c))).toEqual([
      { clave: "comparar", texto: "Por nivel educativo" },
      { clave: "filtro:E_sex", texto: "Sexo: Mujer" },
    ]);
  });
});

describe("la línea solo dice lo que el marco no dice", () => {
  const c = conComparar(conFiltro(SIN_VIVO, MUJER), "E_niv");
  it("el filtro va primero y después la comparación", () => {
    expect(textos({ fichas: fichas(c), oferta: null, dichos: ["Situación laboral"] })).toEqual(["Sexo: Mujer", "Por nivel educativo"]);
  });
  it("lo que el hilo ya muestra como paso no se repite", () => {
    expect(textos({ fichas: fichas(c), oferta: null, dichos: ["Situación laboral", "Sexo: Mujer", "Por nivel educativo"] })).toEqual([]);
    // Con el paso del filtro plegado en "+1", el hilo ya no lo dice: vuelve a la línea.
    expect(textos({ fichas: fichas(c), oferta: null, dichos: ["Situación laboral", "Por nivel educativo"] })).toEqual(["Sexo: Mujer"]);
    // "Mismo gráfico por nivel educativo" también dice la comparación.
    expect(textos({ fichas: fichas(conComparar(SIN_VIVO, "E_niv")), oferta: null, dichos: ["Mismo gráfico por nivel educativo"] })).toEqual([]);
  });
  it("en una relación, el filtro de la fuente ya lo dice el título", () => {
    expect(yaDicho("Seguridad: De acuerdo", ['Principal problema, entre quienes respondieron "De acuerdo" en Seguridad'])).toBe(true);
    expect(yaDicho("Seguridad: De acuerdo", ['Principal problema, entre quienes respondieron "En desacuerdo" en Seguridad'])).toBe(false);
    expect(yaDicho("Sexo: Mujer", ["Seguridad"])).toBe(false);
  });
});

describe("los grupos", () => {
  it("se dicen solo si no se ven todos los que tienen casos", () => {
    const todos = grupos(4);
    expect(textos({ fichas: fichas(), oferta: { grupos: todos, vistos: todos.map((g) => g.codigo) }, dichos: [] })).toEqual([]);
    const muchos = grupos(16);
    expect(textos({ fichas: fichas(), oferta: { grupos: muchos, vistos: muchos.slice(0, 12).map((g) => g.codigo) }, dichos: [] })).toEqual(["12 de 16 grupos"]);
  });
  it("van al final, después del filtro y la comparación", () => {
    const muchos = grupos(5);
    const c = conComparar(conFiltro(SIN_VIVO, MUJER), "E_niv");
    expect(estadoDelFoco({ fichas: fichas(c), oferta: { grupos: muchos, vistos: ["1", "2"] }, dichos: [] }).map((d) => d.clave)).toEqual(["filtro:E_sex", "comparar", "grupos"]);
  });
});
