/**
 * "Guardar como escena" desde Presentar (contrato de escenas, 4.1): la respuesta entra al guion después de la escena
 * actual, como escena válida para el motor; un gráfico traído pasa a gráfico propio; un filtro que el tablero no
 * declara no se guarda tal cual.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../arnes/vivoDelArnes";
import { rotuloPropioDelFiltro } from "./bases";
import { conComparar, conFiltro, conTraido, escenaEnVivo, preguntasEnVivo, PREFIJO_TRAIDO, SIN_VIVO, type ContextoEnVivo } from "./consultasEnVivo";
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
    expect(guardada.estado).toEqual({ filtro: [{ variable: "E_dist", codigo: "1" }], resaltada: null, comparar: "E_niv", diferencias: null });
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

  it("una tarjeta de diferencias sobre un gráfico traído apunta a su id nuevo (contrato E3, 21.7, test 14)", () => {
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conTraido(SIN_VIVO, "S_seg"));
    const traido = viva.recorrido.graficos.find((g) => g.id.startsWith(PREFIJO_TRAIDO));
    if (!traido) throw new Error("sin gráfico traído");
    const conTarjeta = { ...viva, escena: { ...viva.escena, estado: { ...viva.escena.estado, diferencias: { bloque: traido.id, lado: null, variable: "S_seg", codigo: "1", por: "E_dist", otra: null } } } };
    const r = guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", conTarjeta, { preguntas, azar });
    if (r.tipo !== "listo") throw new Error(r.tipo === "no_se_puede" ? r.causa : r.tipo);
    const rec = r.documento.recorridos[0];
    const guardada = escenaDelPaso(r.documento, rec, rec.pasos[r.indice]);
    expect(guardada.estado.diferencias?.bloque).toBe(rec.graficos[0].id);
    expect(guardada.estado.diferencias?.bloque.startsWith(PREFIJO_TRAIDO)).toBe(false);
    expect(validarEscena(guardada, r.documento, rec)).toBeNull();
  });

  it("comparar en vivo por una pregunta deja fuera la tarjeta heredada de la escena (decisión D1)", () => {
    const base = escena("s-laboral");
    const conTarjeta = { ...base, estado: { ...base.estado, diferencias: { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", por: "E_dist", otra: null } } };
    const viva = escenaEnVivo(ctx, conTarjeta, conComparar(SIN_VIVO, "E_niv"));
    const r = guardarLoEnVivo(TABLERO_VIVO, "r_vivo", "s-laboral", viva, { preguntas, azar });
    if (r.tipo !== "listo") throw new Error(r.tipo === "no_se_puede" ? r.causa : r.tipo);
    const rec = r.documento.recorridos[0];
    expect(escenaDelPaso(r.documento, rec, rec.pasos[r.indice]).estado).toMatchObject({ comparar: "E_niv", diferencias: null });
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

  it("con varias bases, el filtro declarado es de la base del bloque de la escena", () => {
    const base = TABLERO_VIVO.bases;
    const dos: Tablero = { ...TABLERO_VIVO, bases: { ...base, predeterminada: "uno" }, paginas: TABLERO_VIVO.paginas.map((p) => ({ ...p, base_datos: "dos" })) };
    const viva = escenaEnVivo({ ...ctx, tablero: dos }, escena("s-laboral"), conFiltro(SIN_VIVO, { variable: "E_sex", codigo: "2" }));
    const hecho = guardarLoEnVivo(dos, "r_vivo", "s-laboral", viva, { preguntas, azar, declarar: true });
    if (hecho.tipo !== "listo") throw new Error(hecho.tipo);
    expect(hecho.documento.cortes.origen).toEqual({ E_sex: "dos" });
    // En la base predeterminada no se anota origen.
    const igual: Tablero = { ...dos, paginas: TABLERO_VIVO.paginas.map((p) => ({ ...p, base_datos: "uno" })) };
    const h2 = guardarLoEnVivo(igual, "r_vivo", "s-laboral", viva, { preguntas, azar, declarar: true });
    if (h2.tipo !== "listo") throw new Error(h2.tipo);
    expect(h2.documento.cortes.origen).toBeUndefined();
  });

  it("el texto de declarar dice con cuántas opciones se ofrece cada filtro", () => {
    const nombre = (v: string) => preguntas.get(v)?.nombre ?? v;
    const cuantas = (v: string) => preguntas.get(v)?.opciones.length ?? 0;
    const n = cuantas("E_sex");
    expect(n).toBeGreaterThan(0);
    expect(textoDeDeclarar(["E_sex"], false, nombre, cuantas)).toBe(`Sexo no está entre los filtros del tablero. Al guardar se declara como filtro y el tablero publicado lo ofrece con sus ${n} opciones.`);
    expect(textoDeDeclarar(["E_sex", "L_sit"], false, nombre, cuantas)).toContain(`los ofrece con sus ${n} y ${cuantas("L_sit")} opciones.`);
  });

  it("una escena que ya no está en el recorrido no se guarda", () => {
    const t: Tablero = TABLERO_VIVO;
    const viva = escenaEnVivo(ctx, escena("s-laboral"), conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "1" }));
    expect(guardarLoEnVivo(t, "r_vivo", "no-existe", viva, { preguntas }).tipo).toBe("no_se_puede");
  });
});
