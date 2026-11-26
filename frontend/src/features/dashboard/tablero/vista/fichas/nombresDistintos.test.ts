/**
 * "Comparar por" y "Filtro" sin dos nombres iguales (prueba con un estudio real, R15 y D2): una pregunta y su
 * recodificada se llamaban "Ciclo" las dos, y tres preguntas "¿En dónde vives actualmente?". La recodificada lo dice y va
 * primero; si nada dice cuál es cuál, cada una suma su nombre en el instrumento.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../../arnes/vivoDelArnes";
import { escenaDelPaso } from "../../escenas/escenaDelPaso";
import { BASE_SIN_ESTUDIO, rotuloPropioDelFiltro } from "../../modelo/bases";
import { preguntasEnVivo, SIN_VIVO, type ContextoEnVivo, type PreguntaEnVivo } from "../../modelo/consultasEnVivo";
import { PASO_DEL_GUION } from "../../modelo/exploracion";
import type { Escena, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { modeloDeFichas } from "./modeloDeFichas";
import { nombresDistintos, recodificadasPrimero, type PreguntaConNombre } from "./nombresDistintos";

const op = (...etiquetas: string[]) => etiquetas.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));
const p = (variable: string, nombre: string, opciones: string[], extra: Partial<PreguntaConNombre> = {}): PreguntaConNombre => ({ variable, nombre, enunciado: nombre, propio: false, opciones: op(...opciones), ...extra });
const solo = (x: PreguntaConNombre) => x.nombre;

describe("nombres distintos", () => {
  it("los que ya se distinguen quedan enteros", () => {
    expect(nombresDistintos([p("a", "Sexo", ["H", "M"]), p("b", "Edad", ["1", "2"])], solo)).toEqual(["Sexo", "Edad"]);
  });

  it("una pregunta y su recodificada: la recodificada lo dice y va primero", () => {
    const ciclo = p("A1", "Ciclo", ["6", "7", "8", "9"]);
    const recod = p("A1_recod", "Ciclo", ["6 y 7", "8 y 9"]);
    expect(nombresDistintos([ciclo, recod], solo)).toEqual(["Ciclo", "Ciclo (recodificada)"]);
    expect(recodificadasPrimero([ciclo, recod], solo).map((x) => x.variable)).toEqual(["A1_recod", "A1"]);
  });

  it("tres con el mismo enunciado (estudio real): la recodificada lo dice y las otras dos, su nombre en el instrumento", () => {
    const enunciado = "¿En dónde vives actualmente?";
    const xs = [p("A5", "Lugar de nacimiento", ["Lima"]), p("A6", enunciado, ["Lima", "Callao", "Lima provincias"]), p("A7", enunciado, ["Casa", "Pensión"]), p("A7_recod", enunciado, ["Casa", "Otro"])];
    const orden = recodificadasPrimero(xs, solo);
    expect(orden.map((x) => x.variable)).toEqual(["A5", "A7_recod", "A6", "A7"]);
    expect(nombresDistintos(orden, solo)).toEqual(["Lugar de nacimiento", `${enunciado} (recodificada)`, `${enunciado} (A6)`, `${enunciado} (A7)`]);
  });

  it("primero la página del tablero donde se usa", () => {
    const xs = [p("A6", "¿En dónde vives?", ["Lima", "Callao"]), p("A7", "¿En dónde vives?", ["Lima", "Callao"])];
    expect(nombresDistintos(xs, solo, (v) => (v === "A7" ? "Crianza" : null))).toEqual(["¿En dónde vives?", "¿En dónde vives? (página Crianza)"]);
  });

  it("con un rótulo corto repetido, el enunciado de cada una", () => {
    const xs = [p("A", "Zona", ["1"], { propio: true, enunciado: "Zona donde vive" }), p("B", "Zona", ["1"], { propio: true, enunciado: "Zona donde estudia" })];
    expect(nombresDistintos(xs, solo)).toEqual(["Zona (Zona donde vive)", "Zona (Zona donde estudia)"]);
  });

  it("si nada dice cuál es cuál, su nombre en el instrumento", () => {
    const xs = [p("A", "Lugar", ["Lima", "Callao"]), p("B", "Lugar", ["Lima", "Extranjero"]), p("C", "Lugar", ["Lima", "Callao"])];
    expect(nombresDistintos(xs, solo)).toEqual(["Lugar (A)", "Lugar (B)", "Lugar (C)"]);
  });
});

describe("las fichas del foco no repiten nombres", () => {
  it("Comparar por distingue dos preguntas que se llaman igual", () => {
    const sexo = FUENTE_VIVA.variables.find((v) => v.variable === "E_sex") as VariableDeFuente;
    const copia: VariableDeFuente = { ...sexo, variable: "E_sex_recod", categorias: sexo.categorias.slice(0, 2), opciones: sexo.opciones.slice(0, 2) };
    // La recodificada lleva el mismo rótulo que la original: las dos se llamarían "Sexo".
    const tablero: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_niv"] }, rotulos: { ...TABLERO_VIVO.rotulos, [BASE_SIN_ESTUDIO]: { ...TABLERO_VIVO.rotulos[BASE_SIN_ESTUDIO], E_sex_recod: "Sexo" } } };
    const preguntas = new Map(preguntasEnVivo([...FUENTE_VIVA.variables, copia], (v) => rotuloPropioDelFiltro(tablero, v) ?? "").map((x): [string, PreguntaEnVivo] => [x.variable, x]));
    const ctx: ContextoEnVivo = { tablero, recorrido: tablero.recorridos[0], activa: null, preguntas, nombreDe: (b) => b.id };
    const escena = ESCENAS_VIVAS.find((e) => e.id === "s-vivienda") as Escena;
    const fichas = modeloDeFichas({ ctx, escena, vista: escenaDelPaso(ctx, escena, { ...PASO_DEL_GUION, condiciones: SIN_VIVO, disposicion: { tipo: "foco", clave: "u~b_lab" } }, 1) });
    const comparar = fichas.find((f) => f.clave === "comparar");
    const textos = comparar?.lista?.().grupos.flatMap((g) => g.acciones.map((a) => a.texto)) ?? [];
    const deSexo = textos.filter((t) => t.startsWith("Sexo"));
    expect(deSexo).toEqual(["Sexo (recodificada)", "Sexo"]);
    expect(textos.join(" ")).not.toContain("E_sex");
  });

  it("Comparar por no ofrece una pregunta con todos sus casos en una opción (el consentimiento de una base limpia)", () => {
    const sexo = FUENTE_VIVA.variables.find((v) => v.variable === "E_sex") as VariableDeFuente;
    const acepta: VariableDeFuente = {
      ...sexo,
      variable: "acepta",
      etiqueta: "¿Aceptas participar en esta encuesta?",
      categorias: [
        { codigo: "1", etiqueta: "Sí", n: 400, menos_del_minimo: false },
        { codigo: "2", etiqueta: "No", n: 0, menos_del_minimo: true },
      ],
      opciones: [{ codigo: "1", etiqueta: "Sí" }, { codigo: "2", etiqueta: "No" }],
    };
    const tablero: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_niv"] } };
    const preguntas = new Map(preguntasEnVivo([...FUENTE_VIVA.variables, acepta], (v) => rotuloPropioDelFiltro(tablero, v) ?? "").map((x): [string, PreguntaEnVivo] => [x.variable, x]));
    const ctx: ContextoEnVivo = { tablero, recorrido: tablero.recorridos[0], activa: null, preguntas, nombreDe: (b) => b.id };
    const escena = ESCENAS_VIVAS.find((e) => e.id === "s-vivienda") as Escena;
    const fichas = modeloDeFichas({ ctx, escena, vista: escenaDelPaso(ctx, escena, { ...PASO_DEL_GUION, condiciones: SIN_VIVO, disposicion: { tipo: "foco", clave: "u~b_lab" } }, 1) });
    const textos = fichas.find((f) => f.clave === "comparar")?.lista?.().grupos.flatMap((g) => g.acciones.map((a) => a.texto)) ?? [];
    expect(textos.length).toBeGreaterThan(0);
    expect(textos.join(" ")).not.toContain("Aceptas participar");
  });
});
