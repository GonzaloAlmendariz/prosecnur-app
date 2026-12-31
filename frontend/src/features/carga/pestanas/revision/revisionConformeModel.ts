// Carga › Revisión con todo conforme (segunda pasada, C-12): en lugar de dos
// vacíos en paralelo ("Nada por decidir" al centro y "Nada que decidir" en una
// columna Decisión), la mesa muestra un solo estado conforme con lo que se
// comprobó. Las cifras salen de la misma lista de comprobaciones que pinta la
// columna izquierda (`comprobacionesDeRevision`), así que no hay dos lecturas.
// Lógica pura: la vista solo pinta.

import type { CargaReviewPayload } from "../../../../api/client";
import { codigosResueltos, pideDecision, type ClaveDeComprobacion, type Comprobacion } from "./comprobacionesModel";

export type FilaConforme = { clave: ClaveDeComprobacion; titulo: string; detalle: string };

export type ResumenConforme =
  /** Todo conforme sobre una base con filas: la ficha de lo comprobado. */
  | { tipo: "conforme"; filas: FilaConforme[] }
  /** Nada por decidir, pero la base no tiene filas: no hay buena noticia que dar. */
  | { tipo: "sin-filas" }
  /** Nada por decidir, pero no hay ninguna cifra que lo respalde (ni filas ni preguntas contadas). */
  | { tipo: "sin-cifras" };

/**
 * El estado conforme de la base, o `null` si la base no está conforme (falta un
 * insumo, la revisión no llegó o alguna comprobación pide una decisión). Una
 * buena noticia exige una base con algo contado: con 0 filas no hay ficha, y
 * sin el conteo de filas solo la hay si el motor contó las preguntas del
 * formulario (n > 0).
 */
export function resumenConforme({
  lista,
  revision,
  leyendo,
  conInsumos,
  filas,
}: {
  lista: readonly Comprobacion[];
  revision: CargaReviewPayload | null;
  leyendo: boolean;
  conInsumos: boolean;
  /** Filas de la base revisada, si el estudio las publica. */
  filas: number | null;
}): ResumenConforme | null {
  if (!conInsumos || leyendo || !revision) return null;
  const juzgadas = lista.filter((c) => c.grupo === "comprobacion");
  if (juzgadas.length === 0 || juzgadas.some(pideDecision)) return null;
  if (filas !== null && filas <= 0) return { tipo: "sin-filas" };
  if (filas === null && revision.compatibility.expected_columns <= 0) return { tipo: "sin-cifras" };
  return {
    tipo: "conforme",
    // El formulario solo dice "Cargado": la ficha empieza por lo que se contó.
    filas: juzgadas
      .filter((c) => c.clave !== "formulario")
      .map(({ clave, titulo, detalle }) => ({ clave, titulo, detalle })),
  };
}

/**
 * Si el centro muestra el estado conforme con la comprobación elegida. Las que
 * no tienen un detalle propio (el formulario, las respuestas, las preguntas,
 * los códigos que coinciden, ninguna columna extra) no reemplazan el estado
 * conforme; las que sí lo tienen (columnas extra ya incorporadas, avisos de
 * fuentes, declaraciones) abren su detalle como siempre.
 */
export function centroConforme(elegida: ClaveDeComprobacion | null, revision: CargaReviewPayload | null): boolean {
  if (elegida === null) return true;
  if (elegida === "codigos" && codigosResueltos(revision)) return false;
  if (elegida === "formulario" || elegida === "respuestas" || elegida === "columnas" || elegida === "codigos") return true;
  return elegida === "extra" && revision?.propias?.n_extra === 0;
}
