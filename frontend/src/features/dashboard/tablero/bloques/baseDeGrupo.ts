/**
 * La base de cada grupo de un resultado con segmento. El motor la publica en el
 * `denominador` de cada celda (casos sin ponderar del grupo); aquí solo se lee
 * y se dice. Sin ella (paquete anterior, modo estricto que la oculta) no se
 * muestra nada a la vista: la tabla accesible sí dice "sin base". Si las preguntas de un bloque traen bases
 * distintas para el mismo grupo, se dice el rango que el resultado ya trae (mínimo y máximo, sin sumar ni promediar).
 *
 * Archivo puro: sin React.
 */

import { formatoCasos, formatoEntero } from "../modelo/formato";
import type { Segmento } from "./indicador";

type ConBase = { etiqueta: string; base: number | null; baseHasta?: number | null };

/**
 * Los casos del grupo para la vista ("642 casos"), o `null` sin base. Con `hasta` (las preguntas del bloque traen
 * bases distintas para el mismo grupo) dice el rango: "de 9 a 597 casos".
 */
export function casosDelGrupo(base: number | null | undefined, hasta?: number | null): string | null {
  if (base !== null && base !== undefined && hasta !== null && hasta !== undefined && hasta !== base) {
    const desde = Math.min(base, hasta);
    const tope = Math.max(base, hasta);
    return `de ${formatoEntero(desde)} a ${formatoCasos(tope)}`;
  }
  const texto = base !== null && base !== undefined ? formatoCasos(base) : "";
  return texto || null;
}

/** Texto de ayuda de un grupo (`title`): su nombre y, si hay, sus casos. */
export function tituloDeGrupo(s: ConBase): string | undefined {
  const casos = casosDelGrupo(s.base, s.baseHasta);
  if (!s.etiqueta) return casos ?? undefined;
  return casos ? `${s.etiqueta}: ${casos}` : s.etiqueta;
}

/** Encabezado de columna de la tabla accesible: el nombre y su base, o "sin base" si el resultado no la trae. */
export function encabezadoDeGrupo(s: ConBase): string {
  return `${s.etiqueta} (${casosDelGrupo(s.base, s.baseHasta) ?? "sin base"})`;
}

/** Base exacta de una celda para su `title` y la tabla accesible, solo cuando la columna dice un rango. */
export function baseDeCelda(s: Pick<Segmento, "baseHasta">, denominador: number | null | undefined): string | null {
  return s.baseHasta !== undefined && s.baseHasta !== null ? casosDelGrupo(denominador) : null;
}
