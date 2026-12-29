// Qué compara un gráfico de varias preguntas (mapa de calor, barras por público, respuestas en columnas): bases distintas o
// los grupos de una pregunta de una base, sus preguntas y las respuestas que suman la cifra. Módulo puro.

import { conCorte, opcionesDe, type Opcion } from "../brecha/modeloBrechaGrupos";
import { esComodin } from "../publicosGrafico/modeloPublicos";
import { parseVarRef, type VarWithSource } from "../../useVariables";

type Args = Readonly<Record<string, unknown>>;
export const EN_COLUMNAS = "p_sintesis_columnas";
const CON_COMPARACION: ReadonlySet<string> = new Set(["p_sintesis_calor", "p_sintesis_premisas", EN_COLUMNAS]);
/** Los datos que se eligen aquí y no en la lista general de campos. */
const PROPIOS: ReadonlySet<string> = new Set(["vars", "cruce", "grupos", "corte", "corte_etiqueta"]);
/** Los paneles que caben en una lámina de respuestas en columnas (`.COLUMNAS_MAX_PUBLICOS`). */
const MAX_COLUMNAS = 5;

export const eligeQueSeCompara = (graficador: string): boolean => CON_COMPARACION.has(graficador);
export const seEligeEnLaComparacion = (graficador: string, arg: string): boolean => eligeQueSeCompara(graficador) && PROPIOS.has(arg);
export const topeDeGrupos = (graficador: string): number => (graficador === EN_COLUMNAS ? MAX_COLUMNAS : Number.POSITIVE_INFINITY);

export const refsDe = (vars: unknown): string[] =>
  (Array.isArray(vars) ? vars : vars && typeof vars === "object" ? Object.values(vars) : [vars]).flat().filter((r): r is string => typeof r === "string" && r !== "");
const baseDe = (ref: string): string => parseVarRef(ref).source ?? "";
const elegidos = (args: Args): string[] => (Array.isArray(args.grupos) ? args.grupos : [args.grupos]).filter((g): g is string => typeof g === "string" && g !== "");

/** Con `cruce` guardado, aunque esté vacío, se comparan grupos: falta elegir la variable. */
export const porGrupos = (args: Args): boolean => typeof args.cruce === "string";

/** Las preguntas de una sola base: las de la primera, o todas sus preguntas de escala donde el gráfico las admite. */
function preguntasDeUnaBase(graficador: string, refs: readonly string[], base: string): string[] {
  const suyas = refs.filter((r) => baseDe(r) === base);
  if (graficador === EN_COLUMNAS) return suyas.filter((r) => !esComodin(r)).slice(0, 1);
  return suyas.length ? suyas : base ? [`${base}$*`] : [];
}

export function aGrupos(graficador: string, args: Args): Record<string, unknown> {
  const refs = refsDe(args.vars);
  return { cruce: "", grupos: null, vars: preguntasDeUnaBase(graficador, refs, refs.length ? baseDe(refs[0]) : "") };
}
export const aBases = (): Record<string, unknown> => ({ cruce: null, grupos: null });

/** Elegir la variable de grupo. Si es de otra base, las preguntas pasan a las de esa base. */
export function conVariableDeGrupo(graficador: string, args: Args, ref: string | null, grupos: readonly string[] | null = null): Record<string, unknown> {
  if (!ref) return { cruce: "", grupos: null };
  return { cruce: ref, grupos: grupos?.length ? [...grupos] : null, vars: preguntasDeUnaBase(graficador, refsDe(args.vars), baseDe(ref)) };
}

export type GrupoComparado = { codigo: string; nombre: string; n: number | null; incluido: boolean };

/**
 * Los grupos en el orden del gráfico y, detrás, los que no van. Sin lista guardada van todos los que tienen casos. Un código
 * guardado que ya no está en la pregunta se conserva a la vista para poder quitarlo.
 */
export function gruposComparados(args: Args, opciones: readonly Opcion[], casos: ReadonlyMap<string, number> | null): GrupoComparado[] {
  const n = (c: string) => casos?.get(c) ?? null;
  const guardados = elegidos(args);
  const todos = opciones.filter((o) => !casos || (casos.get(o.codigo) ?? 0) > 0).map((o) => o.codigo);
  const van = guardados.length ? guardados : todos;
  const nombre = new Map(opciones.map((o) => [o.codigo, o.etiqueta]));
  const fila = (codigo: string, incluido: boolean): GrupoComparado => ({ codigo, nombre: nombre.get(codigo) ?? codigo, n: n(codigo), incluido });
  return [...van.map((c) => fila(c, true)), ...opciones.filter((o) => !van.includes(o.codigo)).map((o) => fila(o.codigo, false))];
}

export function alternarGrupo(grupos: readonly GrupoComparado[], codigo: string): string[] {
  const van = grupos.filter((g) => g.incluido).map((g) => g.codigo);
  return van.includes(codigo) ? van.filter((c) => c !== codigo) : [...van, codigo];
}
export function moverGrupo(grupos: readonly GrupoComparado[], codigo: string, delta: -1 | 1): string[] {
  const van = grupos.filter((g) => g.incluido).map((g) => g.codigo);
  const i = van.indexOf(codigo), j = i + delta;
  if (i < 0 || j < 0 || j >= van.length) return van;
  [van[i], van[j]] = [van[j], van[i]];
  return van;
}

/** Las respuestas de la escala: las de la primera pregunta o, con todas las de una base, las de una que tenga las ya elegidas. */
export function escalaDelGrafico(variables: readonly VarWithSource[], args: Args, codigos: readonly string[]): Opcion[] {
  const refs = refsDe(args.vars);
  const suelta = refs.find((r) => !esComodin(r));
  if (suelta) return opcionesDe(variables, suelta);
  const base = refs.length ? baseDe(refs[0]) : "";
  const escalas = variables.filter((v) => v.source === base && (v.choices?.length ?? 0) >= 3);
  // Sin ninguna respuesta elegida, la escala que más preguntas de la base comparten: el control sigue a la vista para volver a elegir.
  const clave = (v: VarWithSource) => (v.choices ?? []).map((o) => String(o.name)).join("|");
  const veces = (v: VarWithSource) => escalas.filter((o) => clave(o) === clave(v)).length;
  const con = codigos.length ? escalas.find((v) => codigos.every((c) => v.choices?.some((o) => String(o.name) === c)))
    : escalas.reduce<VarWithSource | undefined>((m, v) => (!m || veces(v) > veces(m) ? v : m), undefined);
  return con ? opcionesDe(variables, `${con.source}$${con.name}`) : [];
}

/** El corte con una respuesta más o menos, en el orden de la escala. */
export function conRespuesta(args: Args, escala: readonly Opcion[], codigo: string, marcada: boolean): Record<string, unknown> {
  const van = new Set(String(conCorte(args, codigo, marcada).corte).split(",").filter(Boolean));
  const orden = escala.map((o) => o.codigo);
  return { corte: [...van].sort((a, b) => orden.indexOf(a) - orden.indexOf(b)).join(",") };
}
