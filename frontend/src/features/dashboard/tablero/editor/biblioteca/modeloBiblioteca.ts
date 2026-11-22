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
 * La búsqueda no distingue tildes ni mayúsculas y mira el enunciado, el
 * nombre corto, la sección y el tipo de pregunta.
 *
 * Archivo puro: sin React.
 */

import { CATALOGO, FAMILIAS, NOMBRE_DE_PREGUNTA, tiposDisponibles, type EntradaDeCatalogo, type Familia } from "../../modelo/catalogo";
import type { Tablero, TipoBloque, VariableDeFuente, RotulosDeBase } from "../../modelo/tipos";

export const SIN_SECCION = "Sin sección";

export function normalizarBusqueda(t: string): string {
  return t.toLocaleLowerCase("es").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
}

export type GrupoDePreguntas = { id: string; seccion: string; preguntas: VariableDeFuente[] };

/**
 * Rótulo de la pregunta en la biblioteca: el del documento o, sin él, el
 * enunciado completo. El recorte por palabras puede dejar el sujeto sin
 * predicado ("Vio los mensajes"); aquí la pregunta se elige leyéndola.
 */
export function rotuloEnBiblioteca(v: VariableDeFuente, rotulos: RotulosDeBase): string {
  return rotulos[v.variable] ?? (v.etiqueta.trim() || v.variable);
}

export function gruposDePreguntas(variables: readonly VariableDeFuente[], capas: { excluidas: readonly string[]; rotulos: RotulosDeBase }, busqueda: string): GrupoDePreguntas[] {
  const b = normalizarBusqueda(busqueda);
  const grupos = new Map<string, GrupoDePreguntas>();
  for (const v of variables) {
    if (capas.excluidas.includes(v.variable)) continue;
    const seccion = v.seccion_raiz?.etiqueta?.trim() || SIN_SECCION;
    const id = v.seccion_raiz?.id ?? "";
    if (b) {
      const pajar = normalizarBusqueda(`${v.etiqueta} ${rotuloEnBiblioteca(v, capas.rotulos)} ${seccion} ${NOMBRE_DE_PREGUNTA[v.tipo]}`);
      if (!pajar.includes(b)) continue;
    }
    const g = grupos.get(id) ?? { id, seccion, preguntas: [] };
    g.preguntas.push(v);
    grupos.set(id, g);
  }
  const lista = [...grupos.values()];
  return [...lista.filter((g) => g.id !== ""), ...lista.filter((g) => g.id === "")];
}

export function totalDePreguntas(variables: readonly VariableDeFuente[], excluidas: readonly string[]): number {
  return variables.filter((v) => !excluidas.includes(v.variable)).length;
}

export type GrupoDeBloques = { familia: Familia; tipos: EntradaDeCatalogo[] };

export function gruposDeBloques(conTerritorio: boolean, conVista: (t: TipoBloque) => boolean, busqueda: string): GrupoDeBloques[] {
  const b = normalizarBusqueda(busqueda);
  const ofrecidos = tiposDisponibles(conTerritorio).filter(conVista);
  return FAMILIAS.map((familia) => ({
    familia,
    tipos: ofrecidos
      .map((t) => CATALOGO[t])
      .filter((e) => e.familia === familia && (!b || normalizarBusqueda(`${e.nombre} ${familia}`).includes(b))),
  })).filter((g) => g.tipos.length > 0);
}
