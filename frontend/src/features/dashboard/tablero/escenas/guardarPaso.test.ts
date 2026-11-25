/** Lo que se guarda de un paso: la escena como la acepta el documento, sin claves nuevas, y la causa si no se puede. */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { BASE_SIN_ESTUDIO, rotuloPropioDelFiltro } from "../modelo/bases";
import { conFiltro, conOrden, conReparto, conTarjeta, conTraido, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../modelo/consultasEnVivo";
import { PASO_DEL_GUION, type Paso } from "../modelo/exploracion";
import type { Escena, Tablero } from "../modelo/tipos";
import { CAUSA_AGRUPACION_SIN_GUARDAR } from "../vista/opcion/modeloDelMenu";
import { guardarPaso, notaDeLoQueNoSeGuarda, SIN_NADA_QUE_GUARDAR } from "./guardarPaso";

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "L_sit"] }, agrupaciones: { [BASE_SIN_ESTUDIO]: { L_sit: [{ id: "g_empleo", etiqueta: "Con empleo", codigos: ["1", "2"] }] } } };
const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO, recorrido: TABLERO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const guardar = (id: string, paso: Partial<Paso>) => guardarPaso({ ctx, documento: TABLERO, escena: escena(id), paso: { ...PASO_DEL_GUION, ...paso } });
const guardada = (id: string, paso: Partial<Paso>): Escena => {
  const r = guardar(id, paso);
  if (r.tipo !== "listo") throw new Error(JSON.stringify(r));
  return r.documento.recorridos[0].pasos[r.indice].escena as Escena;
};
const FORMAL = { variable: "L_sit", codigo: "1" };
const MUJER = { variable: "E_sex", codigo: "2" };

describe("guardar un paso", () => {
  it("el guion tal cual no se guarda", () => {
    expect(guardar("s-vivienda", {})).toEqual({ tipo: "no_se_puede", causa: SIN_NADA_QUE_GUARDAR });
  });
  it("dos a la vista: lado a lado, con los que se ven y en su orden", () => {
    const e = guardada("s-confianza", { disposicion: { tipo: "dos", a: "u~b_ser", b: "u~b_vec" } });
    expect(e).toMatchObject({ composicion: "dos-lado", encuadre: { principal: "b_ser" } });
    expect(e.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_ser", "b_vec"]);
  });
  it("una relación: la fuente es el principal y su filtro, el de la escena", () => {
    const e = guardada("s-vivienda", { condiciones: conFiltro(SIN_VIVO, FORMAL), disposicion: { tipo: "relacion", origen: "u~b_lab", ...FORMAL, destino: "u~b_viv" } });
    expect(e).toMatchObject({ composicion: "dos-lado", encuadre: { principal: "b_lab" }, estado: { filtro: [FORMAL] } });
    expect(Object.keys(e).sort()).toEqual(Object.keys(escena("s-vivienda")).sort());
  });
  it("una relación con un gráfico traído: pasa a gráfico propio y sigue siendo el destino", () => {
    const traido = conTraido(conFiltro(SIN_VIVO, FORMAL), "P_pro");
    const e = guardada("s-laboral", { condiciones: traido, disposicion: { tipo: "relacion", origen: "u~b_lab", ...FORMAL, destino: "u~envivo_1" } });
    expect(e.encuadre.bloques[0].bloque).toBe("b_lab");
    expect(e.encuadre.bloques[1].bloque).not.toContain("envivo");
  });
  it("la tarjeta de una relación guarda solo su gráfico, con el filtro de la fuente", () => {
    const t = conTarjeta(conFiltro(SIN_VIVO, { variable: "L_sit", codigo: "1" }), { bloque: "b_viv", lado: null, variable: "V_viv", codigo: "1", segmento: null });
    const e = guardada("s-vivienda", { condiciones: t, comparacion: { por: "E_sex", otra: null }, disposicion: { tipo: "relacion", origen: "u~b_lab", ...FORMAL, destino: "u~b_viv" } });
    expect(e).toMatchObject({ composicion: "uno-ancho", estado: { filtro: [FORMAL], diferencias: { bloque: "b_viv", por: "E_sex" } } });
  });
  it("la raya del total no se guarda y se dice; la de un gráfico traído sí, en su consulta", () => {
    const r = guardar("s-laboral", { condiciones: { ...conFiltro(SIN_VIVO, MUJER), conTotal: true }, disposicion: { tipo: "foco", clave: "u~b_lab" } });
    expect(r).toMatchObject({ tipo: "listo", sinTotal: true });
    const conElTraido = guardar("s-laboral", { condiciones: { ...conTraido(conFiltro(SIN_VIVO, MUJER), "P_pro"), conTotal: true }, disposicion: { tipo: "foco", clave: "u~envivo_1" } });
    expect(conElTraido).toMatchObject({ tipo: "listo", sinTotal: false });
    if (conElTraido.tipo === "listo") expect(conElTraido.documento.recorridos[0].graficos[0].consulta.comparar_total).toBe(true);
  });
  it("la tarjeta de una agrupación no se guarda, con su causa", () => {
    const t = conTarjeta(SIN_VIVO, { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "g_empleo", segmento: null });
    expect(guardar("s-vivienda", { condiciones: t, comparacion: { por: "E_sex", otra: null } })).toEqual({ tipo: "no_se_puede", causa: CAUSA_AGRUPACION_SIN_GUARDAR });
  });
});

// Revisión de contratos, K9: "Guardar como escena" con solo "Ordenar" o solo el reparto creaba una escena sin ninguno de los
// dos y no lo decía.
describe("el orden y el reparto no se guardan", () => {
  const ORDEN = conOrden(SIN_VIVO, true);
  const comparada = (id: string): Escena => ({ ...escena(id), estado: { ...escena(id).estado, comparar: "E_sex" } });
  const guardarLa = (e: Escena, paso: Partial<Paso>, con: ContextoEnVivo = ctx) => guardarPaso({ ctx: con, documento: TABLERO, escena: e, paso: { ...PASO_DEL_GUION, ...paso } });

  it("con la escena completa y solo el orden no hay nada que guardar, y se dice que el orden no se guarda", () => {
    expect(guardar("s-laboral", { condiciones: ORDEN })).toEqual({ tipo: "no_se_puede", causa: "No hay nada que guardar: el orden de mayor a menor no se guarda en una escena." });
  });

  it("con la escena completa y solo el reparto, tampoco", () => {
    expect(guardarLa(comparada("s-laboral"), { condiciones: conReparto(SIN_VIVO, "tabla") })).toEqual({ tipo: "no_se_puede", causa: "No hay nada que guardar: el reparto entre gráfico y tabla no se guarda en una escena." });
  });

  it("con los dos, se nombran los dos", () => {
    expect(guardarLa(comparada("s-laboral"), { condiciones: conReparto(ORDEN, "tabla") })).toEqual({
      tipo: "no_se_puede",
      causa: "No hay nada que guardar: el orden de mayor a menor y el reparto entre gráfico y tabla no se guardan en una escena.",
    });
  });

  it("un orden que no ordena nada (una escala) no se nombra: no hay nada que guardar", () => {
    const seguridad = preguntas.get("S_seg");
    if (!seguridad) throw new Error("sin la pregunta");
    const conEscala: ContextoEnVivo = { ...ctx, preguntas: new Map(preguntas).set("S_seg", { ...seguridad, ordinal: true }) };
    expect(guardarLa(escena("s-seguridad"), { condiciones: ORDEN }, conEscala)).toEqual({ tipo: "no_se_puede", causa: SIN_NADA_QUE_GUARDAR });
  });

  it("con un gráfico en foco se guarda ese encuadre, sin el orden, y se dice", () => {
    const r = guardar("s-vivienda", { condiciones: ORDEN, disposicion: { tipo: "foco", clave: "u~b_lab" } });
    if (r.tipo !== "listo") throw new Error(JSON.stringify(r));
    expect(r.sin).toEqual({ total: false, orden: true, reparto: false });
    const e = r.documento.recorridos[0].pasos[r.indice].escena as Escena;
    expect(e.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_lab"]);
    // El bloque del documento sigue en su orden: el de en vivo no se escribió en ninguna parte.
    const b = r.documento.paginas.flatMap((p) => p.bloques).find((x) => x.id === "b_lab");
    expect(b?.aspecto).toEqual(TABLERO.paginas.flatMap((p) => p.bloques).find((x) => x.id === "b_lab")?.aspecto);
    expect(notaDeLoQueNoSeGuarda(r.sin ?? { total: false, orden: false, reparto: false })).toBe(" El orden de mayor a menor no se guarda.");
  });

  it("con un filtro además, se guarda el filtro y el aviso dice lo que no entró", () => {
    const r = guardarLa(comparada("s-laboral"), { condiciones: { ...conReparto(conOrden(conFiltro(SIN_VIVO, MUJER), true), "tabla"), conTotal: false }, disposicion: { tipo: "foco", clave: "u~b_lab" } });
    if (r.tipo !== "listo") throw new Error(JSON.stringify(r));
    expect(r.sin).toEqual({ total: false, orden: true, reparto: true });
    expect((r.documento.recorridos[0].pasos[r.indice].escena as Escena).estado.filtro).toEqual([MUJER]);
  });

  it("el aviso nombra una, dos o las tres cosas, y nada si todo entró", () => {
    expect(notaDeLoQueNoSeGuarda({ total: false, orden: false, reparto: false })).toBe("");
    expect(notaDeLoQueNoSeGuarda({ total: true, orden: false, reparto: false })).toBe(" La marca del total no se guarda.");
    expect(notaDeLoQueNoSeGuarda({ total: false, orden: false, reparto: true })).toBe(" El reparto entre gráfico y tabla no se guarda.");
    expect(notaDeLoQueNoSeGuarda({ total: true, orden: true, reparto: false })).toBe(" La marca del total y el orden de mayor a menor no se guardan.");
    expect(notaDeLoQueNoSeGuarda({ total: true, orden: true, reparto: true })).toBe(" La marca del total, el orden de mayor a menor y el reparto entre gráfico y tabla no se guardan.");
  });
});
