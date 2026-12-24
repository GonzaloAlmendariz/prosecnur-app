/**
 * Lo que lista la biblioteca (prototipo aprobado, `editor.js`, `listaVariables`
 * y `listaBloques`).
 *
 * - Preguntas: las de la fuente que el tablero no excluye, agrupadas por la
 *   sección del cuestionario (el grupo de primer nivel, `seccion_raiz`), en el
 *   orden del cuestionario. Las que no están en ningún grupo van al final.
 * - Bloques: el catálogo por familia, solo los tipos que se ofrecen en el
 *   estudio y que ya tienen vista.
 *
 * La búsqueda no distingue tildes ni mayúsculas y mira el rótulo, el enunciado,
 * el código de la pregunta, la sección y el tipo. Un filtro de clase
 * (`clasesDePregunta.ts`) deja solo las preguntas de esa clase.
 *
 * Archivo puro: sin React.
 */

import { CATALOGO, FAMILIAS, NOMBRE_DE_PREGUNTA, tiposDisponibles, type EntradaDeCatalogo, type Familia } from "../../modelo/catalogo";
import { baseDeBloque, baseDePagina, basesComparadas } from "../../modelo/bases";
import { perfilDe, tipoDePartida } from "../../modelo/compatibles";
import { NOMBRE_DE_ESTILO, TAMANO_DE_SECCION } from "../../modelo/estiloDeBloque";
import type { NivelTerritorio, Pagina, Tablero, TipoBloque, VariableDeFuente, RotulosDeBase } from "../../modelo/tipos";
import { nombresDistintos, recodificadasPrimero } from "../../vista/fichas/nombresDistintos";
import { contextoDeClases, esDeLaClase, nombreDeSeccion, originalesDeRecodificadas, VARIABLES_CONSTRUIDAS, type ClaseDePregunta, type ContextoDeClases } from "./clasesDePregunta";

export const SIN_SECCION = "Preguntas sin sección";

export function normalizarBusqueda(t: string): string {
  return t.toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

/** `id` vacío: preguntas sin sección; `construidas`: las variables sin sección que van al final de la base. */
export type GrupoDePreguntas = {
  id: string;
  seccion: string;
  preguntas: VariableDeFuente[];
  /** La pregunta original de cada recodificada que se lista, por la variable recodificada: se añade desde su tarjeta. */
  originales: ReadonlyMap<string, VariableDeFuente>;
};

function sinOriginales(preguntas: VariableDeFuente[]): Pick<GrupoDePreguntas, "preguntas" | "originales"> {
  const originales = originalesDeRecodificadas(preguntas);
  const ocultas = new Set([...originales.values()].map((v) => v.variable));
  return { preguntas: preguntas.filter((v) => !ocultas.has(v.variable)), originales };
}

/** Identificador del grupo de variables construidas sin sección; ninguna sección del instrumento puede llamarse así. */
export const ID_DE_CONSTRUIDAS = " construidas";

/** Lo que estrecha la lista además de la búsqueda. */
export type FiltroDeBiblioteca = { clases: readonly ClaseDePregunta[]; contexto: ContextoDeClases };

/**
 * Rótulo de la pregunta en la biblioteca: el del documento o, sin él, el
 * enunciado completo. El recorte por palabras puede dejar el sujeto sin
 * predicado ("Vio los mensajes"); aquí la pregunta se elige leyéndola.
 */
export function rotuloEnBiblioteca(v: VariableDeFuente, rotulos: RotulosDeBase): string {
  return rotulos[v.variable] ?? (v.etiqueta.trim() || v.variable);
}

/**
 * Rótulos de la biblioteca sin dos iguales (`nombresDistintos`): dos preguntas que se llamarían igual (la pregunta y su
 * recodificada, dos con el mismo enunciado) suman entre paréntesis lo que las distingue. Por variable.
 */
export function rotulosDistintosEnBiblioteca(variables: readonly VariableDeFuente[], capas: { excluidas: readonly string[]; rotulos: RotulosDeBase }): Map<string, string> {
  const ofrecidas = variables.filter((v) => !capas.excluidas.includes(v.variable));
  const conNombre = ofrecidas.map((v) => ({
    variable: v.variable,
    nombre: rotuloEnBiblioteca(v, capas.rotulos),
    propio: capas.rotulos[v.variable] !== undefined,
    enunciado: v.etiqueta,
    opciones: v.opciones,
  }));
  const textos = nombresDistintos(conNombre, (p) => p.nombre);
  return new Map(conNombre.map((p, i) => [p.variable, textos[i]]));
}

export function gruposDePreguntas(
  variables: readonly VariableDeFuente[],
  capas: { excluidas: readonly string[]; rotulos: RotulosDeBase; territorio?: { variable: string; nivel: NivelTerritorio } | null },
  busqueda: string,
  filtro?: FiltroDeBiblioteca,
): GrupoDePreguntas[] {
  const b = normalizarBusqueda(busqueda);
  const ctx = filtro?.contexto ?? contextoDeClases(variables, capas.territorio ?? null);
  const clases = filtro?.clases ?? [];
  const grupos = new Map<string, Omit<GrupoDePreguntas, "originales">>();
  for (const v of variables) {
    if (capas.excluidas.includes(v.variable)) continue;
    if (clases.length && !clases.some((c) => esDeLaClase(v, c, ctx))) continue;
    const construida = !v.seccion_raiz && ctx.alFinal.has(v.variable);
    const seccion = v.seccion_raiz ? nombreDeSeccion(v.seccion_raiz.etiqueta, ctx.siglas) || SIN_SECCION : construida ? VARIABLES_CONSTRUIDAS : SIN_SECCION;
    const id = v.seccion_raiz?.id ?? (construida ? ID_DE_CONSTRUIDAS : "");
    if (b) {
      const pajar = normalizarBusqueda(`${v.etiqueta} ${rotuloEnBiblioteca(v, capas.rotulos)} ${v.variable} ${seccion} ${v.seccion?.etiqueta ?? ""} ${NOMBRE_DE_PREGUNTA[v.tipo]}`);
      if (!pajar.includes(b)) continue;
    }
    const g = grupos.get(id) ?? { id, seccion, preguntas: [] as VariableDeFuente[] };
    g.preguntas.push(v);
    grupos.set(id, g);
  }
  // En cada sección, la recodificada va en el lugar de su original y delante de otra que se llame igual.
  const lista = [...grupos.values()].map((g) => ({ ...g, ...sinOriginales(recodificadasPrimero(g.preguntas, (v) => rotuloEnBiblioteca(v, capas.rotulos))) }));
  const sinSeccion = (g: GrupoDePreguntas) => g.id === "" || g.id === ID_DE_CONSTRUIDAS;
  // Las secciones del cuestionario en su orden; después las preguntas sin sección y, al final, las variables construidas.
  return [...lista.filter((g) => !sinSeccion(g)), ...lista.filter((g) => g.id === ""), ...lista.filter((g) => g.id === ID_DE_CONSTRUIDAS)];
}

// --- La sección entera a la página --------------------------------------------------------

/** Las preguntas que la página ya muestra en su base: las de sus bloques y las de sus filas de cifras. */
export function preguntasDeLaPagina(t: Tablero, pagina: Pagina, activa: string | null): Set<string> {
  const base = baseDePagina(t, pagina, activa);
  const out = new Set<string>();
  for (const b of pagina.bloques) {
    for (const c of basesComparadas(b)) if (c.base_datos === base) out.add(c.variable);
    if (!b.consulta || baseDeBloque(t, pagina, b, activa) !== base) continue;
    for (const v of b.consulta.variables) out.add(v);
    for (const it of b.consulta.items) for (const v of it.variables) out.add(v);
  }
  return out;
}

export type SeccionALaPagina = {
  /** Las que se añaden, en el orden del cuestionario. */
  entran: VariableDeFuente[];
  yaEstan: number;
  excluidas: number;
  sinGrafico: number;
};

/**
 * Qué preguntas de la sección entran a la página: las que se listan (con la búsqueda puesta, las que coinciden), no
 * están ya en la página y tienen un gráfico de partida. De las demás, cuántas y por qué.
 */
export function seccionALaPagina(
  grupo: GrupoDePreguntas,
  variables: readonly VariableDeFuente[],
  capas: { excluidas: readonly string[]; rotulos: RotulosDeBase; territorio: { variable: string } | null },
  busqueda: string,
  enLaPagina: ReadonlySet<string>,
  conVista: (t: TipoBloque) => boolean,
  filtro?: FiltroDeBiblioteca,
): SeccionALaPagina {
  // Con la original ya en la página, su recodificada no entra: serían dos gráficos con el mismo título.
  const puesta = (v: VariableDeFuente) => enLaPagina.has(v.variable) || enLaPagina.has(grupo.originales.get(v.variable)?.variable ?? v.variable);
  const faltan = grupo.preguntas.filter((v) => !puesta(v));
  const entran = faltan.filter((v) => conVista(tipoDePartida(perfilDe(v, capas.territorio?.variable ?? null))));
  const deLaSeccion = gruposDePreguntas(variables, { excluidas: [], rotulos: capas.rotulos }, busqueda, filtro).find((g) => g.id === grupo.id)?.preguntas ?? [];
  return {
    entran,
    yaEstan: grupo.preguntas.length - faltan.length,
    excluidas: deLaSeccion.filter((v) => capas.excluidas.includes(v.variable)).length,
    sinGrafico: faltan.length - entran.length,
  };
}

/** Rótulo del botón de la sección. Con todas en la página no queda nada que añadir. */
export function rotuloDeAnadirSeccion(s: SeccionALaPagina, total: number): string {
  const n = s.entran.length;
  if (!n) return s.sinGrafico ? "Sin preguntas que añadir" : "Todas en la página";
  if (n === total) return `Añadir las ${n} preguntas`;
  return n === 1 ? "Añadir 1 pregunta" : `Añadir ${n} preguntas`;
}

/** Las que no entraron y por qué, para el aviso; `null` si entraron todas. */
export function textoDeLasQueNoEntran(s: SeccionALaPagina): string | null {
  const partes: string[] = [];
  const una = (n: number, singular: string, plural: string) => (n === 1 ? `1 ${singular}` : `${n} ${plural}`);
  if (s.yaEstan) partes.push(una(s.yaEstan, "ya estaba en la página", "ya estaban en la página"));
  if (s.excluidas) partes.push(una(s.excluidas, "está excluida en Datos", "están excluidas en Datos"));
  if (s.sinGrafico) partes.push(una(s.sinGrafico, "no tiene gráfico", "no tienen gráfico"));
  return partes.length ? `No se añadieron: ${partes.join("; ")}.` : null;
}

export function totalDePreguntas(variables: readonly VariableDeFuente[], excluidas: readonly string[]): number {
  return variables.filter((v) => !excluidas.includes(v.variable)).length;
}

/** Una tarjeta de la pestaña Bloques: un tipo del catálogo o, con `estilo`, un bloque de ese tipo que nace con él. */
export type EntradaDeBloque = EntradaDeCatalogo & { estilo?: "seccion" };
export type GrupoDeBloques = { familia: Familia; tipos: EntradaDeBloque[] };

/** El título de sección: un texto que nace con ese estilo, a todo el ancho (`modelo/estiloDeBloque.ts`). */
export const ENTRADA_DE_SECCION: EntradaDeBloque = { ...CATALOGO.texto, nombre: NOMBRE_DE_ESTILO.seccion, ...TAMANO_DE_SECCION, estilo: "seccion" };

export function gruposDeBloques(conTerritorio: boolean, conVista: (t: TipoBloque) => boolean, busqueda: string): GrupoDeBloques[] {
  const b = normalizarBusqueda(busqueda);
  const ofrecidos = tiposDisponibles(conTerritorio).filter(conVista);
  // El título de sección va justo después del texto, del que es una forma.
  const entradas = ofrecidos.flatMap((t): EntradaDeBloque[] => (t === "texto" ? [CATALOGO[t], ENTRADA_DE_SECCION] : [CATALOGO[t]]));
  return FAMILIAS.map((familia) => ({
    familia,
    tipos: entradas
      .filter((e) => e.familia === familia && (!b || normalizarBusqueda(`${e.nombre} ${familia}`).includes(b))),
  })).filter((g) => g.tipos.length > 0);
}
