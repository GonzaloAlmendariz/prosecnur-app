/**
 * La base de cada grupo de un resultado con segmento. El motor la publica en el
 * `denominador` de cada celda (casos sin ponderar del grupo); aquí solo se lee
 * y se dice. Sin ella (paquete anterior, modo estricto que la oculta) no se
 * muestra nada a la vista: la tabla accesible sí dice "sin base".
 *
 * Archivo puro: sin React.
 */

import { formatoCasos } from "../modelo/formato";
import type { Segmento } from "./indicador";

/** Los casos del grupo para la vista ("642 casos"), o `null` sin base. */
export function casosDelGrupo(base: number | null | undefined): string | null {
  const texto = base !== null && base !== undefined ? formatoCasos(base) : "";
  return texto || null;
}

/** Texto de ayuda de un grupo (`title`): su nombre y, si hay, sus casos. */
export function tituloDeGrupo(s: Pick<Segmento, "etiqueta" | "base">): string | undefined {
  const casos = casosDelGrupo(s.base);
  if (!s.etiqueta) return casos ?? undefined;
  return casos ? `${s.etiqueta}: ${casos}` : s.etiqueta;
}

/** Encabezado de columna de la tabla accesible: el nombre y su base, o "sin base". */
export function encabezadoDeGrupo(s: Pick<Segmento, "etiqueta" | "base">): string {
  return `${s.etiqueta} (${casosDelGrupo(s.base) ?? "sin base"})`;
}
