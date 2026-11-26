/**
 * Las fichas de condición de un gráfico en foco: qué hay, dónde, qué dice cada una y por qué se apaga; sus listas cambian las
 * condiciones como lo haría el menú o el buscador.
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../../arnes/vivoDelArnes";
import { escenaDelPaso } from "../../escenas/escenaDelPaso";
import { rotuloPropioDelFiltro } from "../../modelo/bases";
import { conComparar, conFiltro, conTarjeta, conTraido, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../../modelo/consultasEnVivo";
import { PASO_DEL_GUION, type Condiciones, type Disposicion } from "../../modelo/exploracion";
import { CAUSA_SIN_FILTRO_TOTAL, CAUSA_TOTAL_DONA } from "../../modelo/frenteAlTotal";
import type { Escena, Tablero } from "../../modelo/tipos";
import { CAUSA_CUATRO_GRAFICOS, CAUSA_DEL_TOPE, type AccionDelMenu } from "../opcion/modeloDelMenu";
import { CAUSA_FILTRO_DE_LA_ESCENA, CAUSA_NO_SE_COMPARA, CAUSA_UN_FILTRO, conCategoria, modeloDeFichas, type FichaDeFoco } from "./modeloDeFichas";

const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO, recorrido: TABLERO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const FOCO_LAB: Disposicion = { tipo: "foco", clave: "u~b_lab" };
const fichas = (id: string, condiciones: Condiciones = SIN_VIVO, disposicion: Disposicion = FOCO_LAB): FichaDeFoco[] =>
  modeloDeFichas({ ctx, escena: escena(id), vista: escenaDelPaso(ctx, escena(id), { ...PASO_DEL_GUION, condiciones, disposicion }, 1) });
const ficha = (fs: FichaDeFoco[], clave: string): FichaDeFoco => {
  const f = fs.find((x) => x.clave === clave);
  if (!f) throw new Error(`no está ${clave}: ${fs.map((x) => x.clave).join()}`);
  return f;
};
const acciones = (f: FichaDeFoco): AccionDelMenu[] => f.lista?.().grupos.flatMap((g) => g.acciones) ?? [];
const accion = (f: FichaDeFoco, clave: string) => acciones(f).find((a) => a.clave === clave);
const MUJER = { variable: "E_sex", codigo: "2" };
const PUERTO = { variable: "E_dist", codigo: "3" };

describe("qué fichas hay", () => {
  it("en la escena completa ninguna; en foco, comparar, filtro, al lado y total, en ese orden", () => {
    expect(fichas("s-vivienda", SIN_VIVO, { tipo: "escena" })).toEqual([]);
    const fs = fichas("s-vivienda");
    expect(fs.map((f) => [f.clave, f.rotulo])).toEqual([["comparar", "Comparar por"], ["filtro", "Filtro"], ["lado", "Al lado"], ["total", "Frente al total"]]);
  });
  it("lo puesto no cambia el orden de las demás: comparar va primero y al lado y total, al final", () => {
    for (const c of [conFiltro(SIN_VIVO, MUJER), conFiltro(conFiltro(SIN_VIVO, MUJER), PUERTO), conComparar(SIN_VIVO, "E_niv")]) {
      const claves = fichas("s-vivienda", c).map((f) => f.clave);
      expect(claves[0]).toBe("comparar");
      expect(claves.slice(-2)).toEqual(["lado", "total"]);
    }
    expect(fichas("s-vivienda", conFiltro(SIN_VIVO, MUJER)).map((f) => f.valor ?? f.rotulo)).toEqual(["Comparar por", "Sexo: Mujer", "Otro filtro", "Al lado", "Frente al total"]);
    expect(fichas("s-vivienda", conFiltro(conFiltro(SIN_VIVO, MUJER), PUERTO)).map((f) => f.clave)).not.toContain("otro-filtro");
  });
  it("con dos a la vista no hay Al lado; con la tarjeta tampoco", () => {
    expect(fichas("s-vivienda", SIN_VIVO, { tipo: "dos", a: "u~b_lab", b: "u~b_viv" }).map((f) => f.clave)).not.toContain("lado");
    const t = conTarjeta(SIN_VIVO, { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", segmento: null });
    expect(fichas("s-vivienda", t).map((f) => f.clave)).not.toContain("lado");
  });
});

describe("comparar por", () => {
  it("ofrece los filtros del tablero y después las demás preguntas, sin la propia", () => {
    const f = ficha(fichas("s-vivienda"), "comparar");
    expect(f.lista?.().grupos.map((g) => [g.rotulo ?? "", g.acciones.map((a) => a.texto)])).toEqual([
      ["", ["Distrito", "Sexo", "Nivel educativo"]],
      ["Otras preguntas", ["Vivienda", "Seguridad", "Confianza en los vecinos", "Servicios municipales", "Principal problema", "Ingreso del hogar"]],
    ]);
    expect(accion(f, "por:E_sex")?.hecho).toMatchObject({ tipo: "estado", estado: { comparar: "E_sex" } });
  });
  it("comparar quita la tarjeta y la raya del total; puesta, dice el grupo y se puede quitar", () => {
    const c: Condiciones = { ...conTarjeta(conFiltro(SIN_VIVO, MUJER), { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", segmento: null }), conTotal: true };
    expect(accion(ficha(fichas("s-vivienda", c), "comparar"), "por:E_niv")?.hecho).toMatchObject({ estado: { comparar: "E_niv", tarjeta: null, conTotal: false } });
    const puesta = ficha(fichas("s-vivienda", conComparar(SIN_VIVO, "E_niv")), "comparar");
    expect(puesta).toMatchObject({ valor: "Por nivel educativo", llena: true });
    expect(accion(puesta, "quitar")).toMatchObject({ causa: null, hecho: { estado: { comparar: null } } });
  });
  it("con dos filtros no cabe; un gráfico ya partido por otra pregunta se compara en vivo (tanda 6: paneles o sustitución)", () => {
    expect(ficha(fichas("s-vivienda", conFiltro(conFiltro(SIN_VIVO, MUJER), PUERTO)), "comparar").causa).toBe(CAUSA_DEL_TOPE);
    expect(ficha(fichas("s-distritos", SIN_VIVO, { tipo: "foco", clave: "u~b_dseg" }), "comparar").causa).not.toBe(CAUSA_NO_SE_COMPARA);
  });
});

describe("filtro", () => {
  it("cambia de categoría y se quita", () => {
    const f = ficha(fichas("s-vivienda", conFiltro(SIN_VIVO, MUJER)), "filtro:E_sex");
    expect(acciones(f).map((a) => [a.texto, a.pulsada ?? false])).toEqual([["Hombre", false], ["Mujer", true], ["Otro", false], ["Quitar", false]]);
    expect(accion(f, "op:1")?.hecho).toMatchObject({ estado: { filtro: [{ variable: "E_sex", codigo: "1" }] } });
    expect(accion(f, "quitar")).toMatchObject({ causa: null, hecho: { estado: { filtro: [] } } });
  });
  it("el del guion cambia de categoría y no se quita; su categoría no se repite en vivo", () => {
    const f = ficha(fichas("s-puerto"), "filtro:E_dist");
    expect(f.valor).toBe("Distrito: Puerto Viejo");
    expect(accion(f, "quitar")?.causa).toBe(CAUSA_FILTRO_DE_LA_ESCENA);
    expect(accion(f, "op:1")?.hecho).toMatchObject({ estado: { filtro: [{ variable: "E_dist", codigo: "1" }] } });
    expect(conCategoria(conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "1" }), escena("s-puerto"), PUERTO).filtro).toEqual([]);
    const cambiada = ficha(fichas("s-puerto", conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "1" })), "filtro:E_dist");
    expect(accion(cambiada, "quitar")?.causa).toBe(CAUSA_FILTRO_DE_LA_ESCENA);
  });
  it("el que cae sobre la propia pregunta no es ficha", () => {
    expect(fichas("s-vivienda", conFiltro(SIN_VIVO, { variable: "L_sit", codigo: "1" })).map((f) => f.clave)).not.toContain("filtro:L_sit");
  });
  it("comparado, solo cabe un filtro y el lugar del segundo lo dice", () => {
    expect(ficha(fichas("s-vivienda", conComparar(conFiltro(SIN_VIVO, MUJER), "E_niv")), "otro-filtro").causa).toBe(CAUSA_UN_FILTRO);
  });
  it("el tope se cuenta con los gráficos a la vista, no con los de la repisa", () => {
    // En s-distritos, el cruce ya está partido por distrito; la barra de distritos, no.
    const c = conFiltro(SIN_VIVO, MUJER);
    expect(ficha(fichas("s-distritos", c, { tipo: "foco", clave: "u~b_dseg" }), "otro-filtro").causa).toBe(CAUSA_DEL_TOPE);
    expect(ficha(fichas("s-distritos", c, { tipo: "foco", clave: "u~b_dist" }), "otro-filtro").causa).toBeNull();
  });
});

describe("al lado", () => {
  it("los de la escena y los que se traen, al lado del que está en foco", () => {
    const f = ficha(fichas("s-vivienda"), "lado");
    expect(accion(f, "esc:u~b_viv")?.hecho).toMatchObject({ disposicion: { tipo: "dos", a: "u~b_lab", b: "u~b_viv" } });
    expect(accion(f, "traer:P_pro")?.hecho).toMatchObject({ estado: { traidos: [{ variable: "P_pro" }] }, disposicion: { tipo: "dos", a: "u~b_lab", b: "u~envivo_1" } });
  });
  it("con cuatro gráficos no se trae otro: la lista lo dice", () => {
    let c = SIN_VIVO;
    for (const v of ["S_seg", "C_vec", "M_ser"]) c = conTraido(c, v);
    const lista = ficha(fichas("s-laboral", c), "lado").lista?.();
    expect(lista?.grupos.map((g) => g.aviso ?? g.acciones.length)).toEqual([3, CAUSA_CUATRO_GRAFICOS]);
  });
});

describe("frente al total", () => {
  it("apagada con su causa sin filtro y en una dona; con filtro se conmuta", () => {
    expect(ficha(fichas("s-vivienda"), "total").causa).toBe(CAUSA_SIN_FILTRO_TOTAL);
    const c = conFiltro(SIN_VIVO, MUJER);
    expect(ficha(fichas("s-vivienda", c, { tipo: "foco", clave: "u~b_viv" }), "total").causa).toBe(CAUSA_TOTAL_DONA);
    const f = ficha(fichas("s-vivienda", c), "total");
    expect(f).toMatchObject({ causa: null, llena: false, hecho: { estado: { conTotal: true } } });
    expect(ficha(fichas("s-vivienda", { ...c, conTotal: true }), "total")).toMatchObject({ llena: true, causa: null, hecho: { estado: { conTotal: false } } });
  });
  it("en una relación la causa es del destino; la dona lo apaga", () => {
    const c = conFiltro(SIN_VIVO, { variable: "L_sit", codigo: "1" });
    expect(ficha(fichas("s-vivienda", c, { tipo: "relacion", origen: "u~b_lab", variable: "L_sit", codigo: "1", destino: "u~b_viv" }), "total").causa).toBe(CAUSA_TOTAL_DONA);
  });
});

describe("el nombre de la comparación", () => {
  it("la línea de estado dice la pregunta con su nombre corto, el mismo de la miga del hilo, no su enunciado", () => {
    // Una pregunta sin rótulo propio (como las del estudio de la QA): en las listas se nombra por su enunciado; puesta, por
    // su nombre corto ("Por sexo", no "Por ¿Cuál es su sexo?").
    const v = "V_viv";
    const p = preguntas.get(v);
    if (!p) throw new Error("sin pregunta");
    const sinRotulo: ContextoEnVivo = { ...ctx, preguntas: new Map([...preguntas].map(([k, q]) => [k, k === v ? { ...q, propio: false } : q])) };
    const e = escena("s-laboral");
    const fs = modeloDeFichas({ ctx: sinRotulo, escena: e, vista: escenaDelPaso(sinRotulo, e, { ...PASO_DEL_GUION, condiciones: conComparar(SIN_VIVO, v), disposicion: FOCO_LAB }, 1) });
    expect(ficha(fs, "comparar").valor).toBe("Por vivienda");
  });
});
