/**
 * "Guardar como escena" desde Presentar (contrato de escenas, 4.1): la respuesta entra al guion después de la escena
 * actual, como escena válida para el motor; un gráfico traído pasa a gráfico propio; un filtro que el tablero no
 * declara no se guarda tal cual.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { rotuloPropioDelFiltro } from "./bases";
import { conComparar, conFiltro, conTraido, escenaEnVivo, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "./consultasEnVivo";
import { guardarLoEnVivo, textoDeDeclarar } from "./escenaDeLoEnVivo";
import { escenaDelPaso } from "./operacionesDeEscenas";
import type { Escena, Tablero } from "./tipos";
import { validarEscena } from "./validarEscena";

const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO_VIVO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO_VIVO, recorrido: TABLERO_VIVO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
let n = 0;
const azar = () => ((n += 1) * 0.0137) % 1;

describe("guardar lo respondido en vivo", () => {
  it("con un filtro declarado: escena válida, después de la actual, titular que nombra lo que se ve, sin apoyo", () => {
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conComparar(conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "1" }), "E_niv"));
    const r = guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas, azar });
    if (r.tipo !== "listo") throw new Error(r.tipo);
    expect(r.indice).toBe(3);
    const rec = r.documento.recorridos[0];
    expect(rec.pasos).toHaveLength(ESCENAS_VIVAS.length + 1);
    expect(rec.pasos[3].id).toBe(r.id);
    const guardada = escenaDelPaso(r.documento, rec, rec.pasos[3]);
    expect(validarEscena(guardada, r.documento, rec)).toBeNull();
    expect(guardada.estado).toEqual({ filtro: [{ variable: "E_dist", codigo: "1" }], resaltada: null, comparar: "E_niv" });
    expect(guardada.titular).toBe("Situación laboral");
    expect(guardada.apoyo).toBe("");
    // El documento de partida no cambia.
    expect(TABLERO_VIVO.recorridos[0].pasos).toHaveLength(ESCENAS_VIVAS.length);
  });

  it("un gráfico traído pasa a gráfico propio del recorrido, con un id del documento", () => {
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conTraido(SIN_VIVO, "S_seg"));
    const r = guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas, azar });
    if (r.tipo !== "listo") throw new Error(r.tipo);
    const rec = r.documento.recorridos[0];
    expect(rec.graficos).toHaveLength(1);
    const g = rec.graficos[0];
    expect(g.id.startsWith("g-")).toBe(true);
    expect(g.consulta.variables).toEqual(["S_seg"]);
    const guardada = escenaDelPaso(r.documento, rec, rec.pasos[r.indice]);
    expect(guardada.encuadre.bloques.map((x) => x.bloque)).toEqual(["b_lab", g.id]);
    expect(validarEscena(guardada, r.documento, rec)).toBeNull();
  });

  it("con un filtro que el tablero no declara no se guarda tal cual: se ofrece declararlo", () => {
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }));
    const r = guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas, azar });
    expect(r).toEqual({ tipo: "declarar", variables: ["E_sex"], combinar: false });
    const hecho = guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas, azar, declarar: true });
    if (hecho.tipo !== "listo") throw new Error(hecho.tipo);
    expect(hecho.documento.cortes.variables).toEqual(["E_dist", "E_sex"]);
    const rec = hecho.documento.recorridos[0];
    expect(validarEscena(escenaDelPaso(hecho.documento, rec, rec.pasos[hecho.indice]), hecho.documento, rec)).toBeNull();
  });

  it("con dos filtros a la vez, declarar también permite combinarlos", () => {
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conFiltro(conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }), { variable: "E_dist", codigo: "1" }));
    expect(guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas, azar })).toEqual({ tipo: "declarar", variables: ["E_sex"], combinar: true });
    const hecho = guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas, azar, declarar: true });
    if (hecho.tipo !== "listo") throw new Error(hecho.tipo);
    expect(hecho.documento.cortes.cruzar_dos).toBe(true);
  });

  it("una pregunta que no sirve como filtro se explica y no se guarda", () => {
    const sinCorte = new Map(preguntas);
    sinCorte.set("E_sex", { ...(preguntas.get("E_sex") as NonNullable<ReturnType<typeof preguntas.get>>), corte: false });
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }));
    expect(guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas: sinCorte, azar, declarar: true })).toEqual({
      tipo: "no_se_puede",
      causa: "Sexo no sirve como filtro del tablero: un filtro es una pregunta de respuesta única.",
    });
  });

  it("el texto de declarar nombra los filtros y lo que cambia para quien lee", () => {
    const nombre = (v: string) => preguntas.get(v)?.nombre ?? v;
    expect(textoDeDeclarar(["E_sex"], false, nombre)).toBe("Sexo no está entre los filtros del tablero. Al guardar se declara como filtro y el tablero publicado lo ofrece.");
    expect(textoDeDeclarar(["V_viv", "L_sit"], true, nombre)).toBe(
      "Vivienda y Situación laboral no están entre los filtros del tablero. Al guardar se declaran como filtros y el tablero publicado los ofrece. La escena usa dos filtros a la vez: el tablero pasa a permitir combinar dos filtros.",
    );
  });

  it("una escena que ya no está en el recorrido no se guarda", () => {
    const t: Tablero = TABLERO_VIVO;
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "1" }));
    expect(guardarLoEnVivo(t, "r_vivo", "no-existe", viva, { preguntas }).tipo).toBe("no_se_puede");
  });
});
