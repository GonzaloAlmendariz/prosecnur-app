/**
 * "Comparar por" y "Filtro" sin dos nombres iguales (prueba con un estudio real, R15): una pregunta y su recodificada
 * se llamaban "Ciclo" las dos, y tres preguntas "¿En dónde vives actualmente?". Se distinguen por lo que ve quien lee,
 * nunca por el código de la variable.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../../arnes/vivoDelArnes";
import { escenaDelPaso } from "../../escenas/escenaDelPaso";
import { BASE_SIN_ESTUDIO, rotuloPropioDelFiltro } from "../../modelo/bases";
import { preguntasEnVivo, SIN_VIVO, type ContextoEnVivo, type PreguntaEnVivo } from "../../modelo/consultasEnVivo";
import { PASO_DEL_GUION } from "../../modelo/exploracion";
import type { Escena, Tablero, VariableDeFuente } from "../../modelo/tipos";
import { modeloDeFichas } from "./modeloDeFichas";
import { nombresDistintos, type PreguntaConNombre } from "./nombresDistintos";

const op = (...etiquetas: string[]) => etiquetas.map((etiqueta, i) => ({ codigo: String(i + 1), etiqueta }));
const p = (variable: string, nombre: string, opciones: string[], extra: Partial<PreguntaConNombre> = {}): PreguntaConNombre => ({ variable, nombre, enunciado: nombre, propio: false, opciones: op(...opciones), ...extra });
const solo = (x: PreguntaConNombre) => x.nombre;

describe("nombres distintos", () => {
  it("los que ya se distinguen quedan enteros", () => {
    expect(nombresDistintos([p("a", "Sexo", ["H", "M"]), p("b", "Edad", ["1", "2"])], solo)).toEqual(["Sexo", "Edad"]);
  });

  it("una pregunta y su recodificada: por su número de opciones", () => {
    const ciclo = p("A1", "Ciclo", ["6", "7", "8", "9"]);
    const recod = p("A1_recod", "Ciclo", ["6 y 7", "8 y 9"]);
    expect(nombresDistintos([ciclo, recod], solo)).toEqual(["Ciclo (4 opciones)", "Ciclo (2 opciones)"]);
  });

  it("primero la página del tablero donde se usa", () => {
    const xs = [p("A6", "¿En dónde vives?", ["Lima", "Callao"]), p("A7", "¿En dónde vives?", ["Lima", "Callao"])];
    expect(nombresDistintos(xs, solo, (v) => (v === "A7" ? "Crianza" : null))).toEqual(["¿En dónde vives?", "¿En dónde vives? (página Crianza)"]);
  });

  it("con un rótulo corto repetido, el enunciado de cada una", () => {
    const xs = [p("A", "Zona", ["1"], { propio: true, enunciado: "Zona donde vive" }), p("B", "Zona", ["1"], { propio: true, enunciado: "Zona donde estudia" })];
    expect(nombresDistintos(xs, solo)).toEqual(["Zona (Zona donde vive)", "Zona (Zona donde estudia)"]);
  });

  it("con las mismas opciones en número, la que solo una tiene; si no, su orden", () => {
    const xs = [p("A", "Lugar", ["Lima", "Callao"]), p("B", "Lugar", ["Lima", "Extranjero"]), p("C", "Lugar", ["Lima", "Callao"])];
    const nombres = nombresDistintos(xs, solo);
    expect(new Set(nombres).size).toBe(3);
    expect(nombres[1]).toBe("Lugar (con Extranjero)");
    expect(nombres.join(" ")).not.toMatch(/\b[ABC]\b/);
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
    expect(deSexo).toHaveLength(2);
    expect(new Set(deSexo).size).toBe(2);
    expect(textos.join(" ")).not.toContain("E_sex");
  });
});
