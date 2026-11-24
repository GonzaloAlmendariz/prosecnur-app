/**
 * Menú de una opción (diseño del menú de una opción, "Acciones"): qué acciones se ofrecen, en qué orden y cuáles se
 * apagan con qué causa (tope de dos preguntas, filtro del guion, cuatro gráficos, la propia pregunta).
 */
import { describe, expect, it } from "vitest";

import { ESCENAS_VIVAS, FUENTE_VIVA, TABLERO_VIVO } from "../../arnes/vivoDelArnes";
import { rotuloPropioDelFiltro } from "../../modelo/bases";
import { CAUSA_COMPARAR_Y_TARJETA, CAUSA_TARJETA_FUERA_DEL_ENCUADRE, conComparar, conFiltro, conTarjeta, conTraido, preguntasEnVivo, SIN_VIVO, type ContextoEnVivo } from "../../modelo/consultasEnVivo";
import { ESPACIO_PORCENTAJE as E } from "../../modelo/formato";
import type { Escena, Tablero } from "../../modelo/tipos";
import {
  CAUSA_AGRUPACION,
  CAUSA_AGRUPACION_FILTRO,
  CAUSA_CUATRO_GRAFICOS,
  CAUSA_DEL_TOPE,
  CAUSA_FILTRO_DEL_GUION,
  CAUSA_SIN_OTRO_GRAFICO,
  causaDelGrupo,
  gruposDeComparar,
  modeloDelMenu,
  navegables,
  type AccionDelMenu,
  type ModeloDelMenu,
  type OpcionDelMenu,
} from "./modeloDelMenu";

// Un tablero que declara distrito, sexo y nivel educativo como cortes (el del arnés declara solo distrito).
const TABLERO: Tablero = { ...TABLERO_VIVO, cortes: { ...TABLERO_VIVO.cortes, variables: ["E_dist", "E_sex", "E_niv"] } };
const preguntas = new Map(preguntasEnVivo(FUENTE_VIVA.variables, (v) => rotuloPropioDelFiltro(TABLERO, v) ?? "").map((p) => [p.variable, p]));
const ctx: ContextoEnVivo = { tablero: TABLERO, recorrido: TABLERO.recorridos[0], activa: null, preguntas, nombreDe: (b) => preguntas.get(b.consulta?.variables[0] ?? "")?.nombre ?? b.id };
const escena = (id: string): Escena => ESCENAS_VIVAS.find((e) => e.id === id) as Escena;
const laboral = escena("s-laboral");
const puerto = escena("s-puerto");

const FORMAL: OpcionDelMenu = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", etiqueta: "Empleo formal", segmento: null, etiquetaSegmento: null, valor: 0.474, n: null, base: 1283 };

const grupo = (m: ModeloDelMenu, clave: string) => m.grupos.find((g) => g.clave === clave);
const accion = (m: ModeloDelMenu, clave: string): AccionDelMenu | undefined => m.grupos.flatMap((g) => [...(g.fichas ?? []), ...g.acciones]).find((a) => a.clave === clave);

describe("una agrupación de opciones", () => {
  it("apaga comparar y filtrar con su causa: el motor las rechaza", () => {
    const m = modeloDelMenu({ ctx, escena: escena("s-vivienda"), vivo: SIN_VIVO, comparacion: null, opcion: { ...FORMAL, codigo: "_otros", etiqueta: "Otros", agrupacion: true } });
    expect(grupo(m, "comparar")?.aviso).toBe(CAUSA_AGRUPACION);
    expect(grupo(m, "comparar")?.fichas?.map((f) => f.causa)).toEqual([CAUSA_AGRUPACION, CAUSA_AGRUPACION, CAUSA_AGRUPACION]);
    expect(accion(m, "total")?.causa).toBe(CAUSA_AGRUPACION);
    expect(accion(m, "otra")?.causa).toBe(CAUSA_AGRUPACION);
    expect(accion(m, "filtrar")?.causa).toBe(CAUSA_AGRUPACION_FILTRO);
    expect(accion(m, "resaltar")?.causa).toBeNull();
  });
});

describe("el menú en foco", () => {
  const enFoco = (n: number) => modeloDelMenu({ ctx, escena: escena("s-vivienda"), vivo: SIN_VIVO, comparacion: null, opcion: FORMAL, disposicion: { tipo: "foco", clave: "u~b_lab" }, enfocables: ["u~b_lab", "u~b_viv"].slice(0, n), clave: "u~b_lab" });
  it("filtrar los demás vuelve a la escena completa; sin otro gráfico, se apaga con su causa", () => {
    expect(accion(enFoco(2), "filtrar")?.hecho).toMatchObject({ tipo: "estado", disposicion: { tipo: "escena" } });
    expect(accion(enFoco(1), "filtrar")?.causa).toBe(CAUSA_SIN_OTRO_GRAFICO);
  });
  it("ofrece guardar aunque solo se haya puesto en foco, y Foco solo en la escena", () => {
    expect(accion(enFoco(2), "guardar")?.causa).toBeNull();
    expect(accion(enFoco(2), "foco")).toBeUndefined();
    const m = modeloDelMenu({ ctx, escena: escena("s-vivienda"), vivo: SIN_VIVO, comparacion: null, opcion: FORMAL, enfocables: ["u~b_lab"], clave: "u~b_lab" });
    expect(accion(m, "foco")?.hecho).toEqual({ tipo: "foco", clave: "u~b_lab" });
  });
});

describe("el menú de una opción", () => {
  it("ofrece, en orden: comparar (fichas, Con el total, Con otra respuesta), filtrar, resaltar, traer y ver la base", () => {
    const m = modeloDelMenu({ ctx, escena: laboral, vivo: SIN_VIVO, comparacion: null, opcion: FORMAL });
    expect(m.cabecera).toEqual({ titulo: "Empleo formal", valor: `47.4${E}%`, detalle: "Situación laboral", extra: null });
    expect(m.grupos.map((g) => g.clave)).toEqual(["comparar", "escena"]);
    expect(grupo(m, "comparar")?.fichas?.map((f) => f.texto)).toEqual(["Distrito", "Sexo", "Nivel educativo"]);
    expect(grupo(m, "comparar")?.acciones.map((a) => a.texto)).toEqual(["Con el total", "Con otra respuesta"]);
    expect(grupo(m, "escena")?.acciones.map((a) => a.texto)).toEqual(["Filtrar los demás gráficos", "Resaltar", "Traer un gráfico", "Ver la base"]);
    // Fuera del guion, sin nada en vivo: no hay "Guardar como escena".
    expect(accion(m, "guardar")).toBeUndefined();
  });

  it("no ofrece comparar por la pregunta de la propia opción", () => {
    const sexo: OpcionDelMenu = { ...FORMAL, bloque: "b_sexo", variable: "E_sex", codigo: "2", etiqueta: "Mujer" };
    expect(gruposDeComparar(ctx, "E_sex", null)).toEqual(["E_dist", "E_niv"]);
    const m = modeloDelMenu({ ctx, escena: escena("s-pagina"), vivo: SIN_VIVO, comparacion: null, opcion: sexo });
    expect(grupo(m, "comparar")?.fichas?.map((f) => f.clave)).toEqual(["por:E_dist", "por:E_niv"]);
  });

  it("en un gráfico partido por grupos, su propio grupo va primero", () => {
    expect(gruposDeComparar(ctx, "S_seg", "E_niv")).toEqual(["E_niv", "E_dist", "E_sex"]);
  });

  it("tope de dos preguntas: con dos filtros ningún grupo cabe y la causa se dice bajo las fichas", () => {
    const dos = conFiltro(conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "3" }), { variable: "V_viv", codigo: "1" });
    const m = modeloDelMenu({ ctx, escena: laboral, vivo: dos, comparacion: null, opcion: FORMAL });
    const fichas = grupo(m, "comparar")?.fichas ?? [];
    // El grupo del propio filtro sí cabe (no se cuenta dos veces); los demás pasan de dos preguntas.
    expect(fichas.find((f) => f.clave === "por:E_dist")?.causa).toBeNull();
    expect(fichas.find((f) => f.clave === "por:E_sex")?.causa).toBe(CAUSA_DEL_TOPE);
    expect(causaDelGrupo(new Set(["E_dist", "V_viv"]), "L_sit", "E_sex")).toBe(CAUSA_DEL_TOPE);
    expect(causaDelGrupo(new Set(["E_dist", "V_viv"]), "L_sit", "E_dist")).toBeNull();
    // El filtro de la propia pregunta no cuenta.
    expect(causaDelGrupo(new Set(["L_sit", "V_viv"]), "L_sit", "E_sex")).toBeNull();
  });

  it("ningún grupo cabe: el aviso va bajo las fichas y Con el total se apaga con la misma causa", () => {
    const tablero: Tablero = { ...TABLERO, cortes: { ...TABLERO.cortes, variables: ["E_sex", "E_niv"] } };
    const c2: ContextoEnVivo = { ...ctx, tablero };
    const dos = conFiltro(conFiltro(SIN_VIVO, { variable: "E_dist", codigo: "3" }), { variable: "V_viv", codigo: "1" });
    const m = modeloDelMenu({ ctx: c2, escena: laboral, vivo: dos, comparacion: null, opcion: FORMAL });
    expect(grupo(m, "comparar")?.aviso).toBe(CAUSA_DEL_TOPE);
    expect(accion(m, "total")?.causa).toBe(CAUSA_DEL_TOPE);
    expect(accion(m, "otra")?.causa).toBe(CAUSA_DEL_TOPE);
  });

  it("filtrar: apagado con el filtro del guion; ya puesto en vivo, es Quitar el filtro", () => {
    const pv: OpcionDelMenu = { ...FORMAL, bloque: "b_dist", variable: "E_dist", codigo: "3", etiqueta: "Puerto Viejo" };
    expect(accion(modeloDelMenu({ ctx, escena: puerto, vivo: SIN_VIVO, comparacion: null, opcion: pv }), "filtrar")?.causa).toBe(CAUSA_FILTRO_DEL_GUION);
    const filtrado = conFiltro(SIN_VIVO, { variable: "L_sit", codigo: "1" });
    const m = modeloDelMenu({ ctx, escena: laboral, vivo: filtrado, comparacion: null, opcion: FORMAL });
    expect(accion(m, "filtrar")).toMatchObject({ texto: "Quitar el filtro", causa: null });
    expect(accion(m, "filtrar")?.hecho).toEqual({ tipo: "estado", estado: SIN_VIVO });
  });

  it("filtrar: la acción hace lo que antes hacía el clic (un filtro más en vivo)", () => {
    const m = modeloDelMenu({ ctx, escena: laboral, vivo: SIN_VIVO, comparacion: null, opcion: FORMAL });
    expect(accion(m, "filtrar")?.hecho).toEqual({ tipo: "estado", estado: { filtro: [{ variable: "L_sit", codigo: "1" }], comparar: null, traidos: [] } });
  });

  it("traer un gráfico: apagado con cuatro gráficos", () => {
    let vivo = SIN_VIVO;
    for (const v of ["S_seg", "C_vec", "M_ser"]) vivo = conTraido(vivo, v);
    const m = modeloDelMenu({ ctx, escena: laboral, vivo, comparacion: null, opcion: FORMAL });
    expect(accion(m, "traer")?.causa).toBe(CAUSA_CUATRO_GRAFICOS);
  });

  it("resaltar: la misma opción otra vez es Quitar el resaltado", () => {
    const r = accion(modeloDelMenu({ ctx, escena: laboral, vivo: SIN_VIVO, comparacion: null, opcion: FORMAL }), "resaltar");
    expect(r?.hecho?.tipo).toBe("estado");
    const resaltado = r?.hecho?.tipo === "estado" ? r.hecho.estado : SIN_VIVO;
    expect(accion(modeloDelMenu({ ctx, escena: laboral, vivo: resaltado, comparacion: null, opcion: FORMAL }), "resaltar")?.texto).toBe("Quitar el resaltado");
  });

  it("ver la base: base del gráfico, la opción y el filtro vigente; los casos solo si el motor los publica", () => {
    const m = modeloDelMenu({ ctx, escena: puerto, vivo: SIN_VIVO, comparacion: null, opcion: FORMAL });
    expect(accion(m, "base")?.sub?.datos).toEqual([
      ["Base del gráfico", "1,283 casos"],
      ["Empleo formal", `47.4${E}%`],
      ["Filtro", "Distrito: Puerto Viejo"],
    ]);
    const conCasos = modeloDelMenu({ ctx, escena: laboral, vivo: SIN_VIVO, comparacion: null, opcion: { ...FORMAL, n: 608 } });
    expect(accion(conCasos, "base")?.sub?.datos?.[1]).toEqual(["Empleo formal", `608 (47.4${E}%)`]);
    expect(accion(conCasos, "base")?.sub?.datos?.[2]).toEqual(["Filtro", "Ninguno"]);
  });

  it("con la tarjeta abierta, la ficha elegida queda marcada y la escena se puede guardar", () => {
    const vivo = conTarjeta(SIN_VIVO, { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", segmento: null });
    const m = modeloDelMenu({ ctx, escena: laboral, vivo, comparacion: { por: "E_sex", otra: null }, opcion: FORMAL });
    expect(accion(m, "por:E_sex")?.pulsada).toBe(true);
    expect(accion(m, "por:E_niv")?.pulsada).toBe(false);
    expect(accion(m, "guardar")?.causa).toBeNull();
    // "Con otra respuesta" parte por el grupo de la tarjeta abierta.
    const otra = accion(m, "otra")?.sub?.acciones?.[0];
    expect(otra?.hecho).toEqual({ tipo: "tarjeta", por: "E_sex", otra: "2" });
  });

  it("guardar se apaga con su causa: comparar por y tarjeta juntos (D1) o un gráfico que la vista general no lista (D2)", () => {
    const t = { bloque: "b_lab", lado: null, variable: "L_sit", codigo: "1", segmento: null };
    const comparada = conTarjeta(conComparar(SIN_VIVO, "E_niv"), t);
    expect(accion(modeloDelMenu({ ctx, escena: laboral, vivo: comparada, comparacion: { por: "E_sex", otra: null }, opcion: FORMAL }), "guardar")?.causa).toBe(CAUSA_COMPARAR_Y_TARJETA);
    const pagina = escena("s-pagina");
    const enPagina = (bloques: Escena["encuadre"]["bloques"]) =>
      accion(modeloDelMenu({ ctx, escena: { ...pagina, encuadre: { ...pagina.encuadre, bloques } }, vivo: conTarjeta(SIN_VIVO, t), comparacion: { por: "E_sex", otra: null }, opcion: FORMAL }), "guardar")?.causa;
    expect(enPagina([])).toBe(CAUSA_TARJETA_FUERA_DEL_ENCUADRE);
    expect(enPagina(pagina.encuadre.bloques)).toBeNull();
  });

  it("una fila de distritos de un mapa o de un cruce (no la respuesta a la pregunta del gráfico) va sin Comparar por", () => {
    const distrito: OpcionDelMenu = { ...FORMAL, bloque: "b_dseg", variable: "E_dist", codigo: "1", etiqueta: "Villa Aurora" };
    const m = modeloDelMenu({ ctx, escena: escena("s-distritos"), vivo: SIN_VIVO, comparacion: null, opcion: distrito });
    expect(grupo(m, "comparar")).toBeUndefined();
    expect(m.grupos[0].acciones[0].clave).toBe("filtrar");
  });

  it("las flechas recorren solo las acciones que se pueden hacer", () => {
    const m = modeloDelMenu({ ctx, escena: puerto, vivo: SIN_VIVO, comparacion: null, opcion: { ...FORMAL, bloque: "b_lab" } });
    expect(navegables(m).every((a) => a.causa === null)).toBe(true);
  });
});
