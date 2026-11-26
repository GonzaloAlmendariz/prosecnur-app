/**
 * Color de una opción según la lista de opciones de su pregunta (colores por lista, E5;
 * `modelo/paletas.ts`). La misma opción toma el mismo color en todos los bloques: el
 * guardado en `paletas` si es del catálogo de datos y, si no, el de partida de la lista
 * (divergente si es una escala confirmada, categórica si no) en la posición de la opción.
 *
 * Sin la lista de la pregunta (el visor publicado, que todavía no la recibe, o una
 * pregunta sin lista), devuelve `null` y el bloque usa su color de partida.
 *
 * Puro: sin React. No calcula cifras.
 */

import type { ContextoDeBloque } from "../modelo/contratoVista";
import { coloresDeLista, tieneColoresPropios } from "../modelo/paletas";

/** Lo que el color de una opción lee del contexto: la lista de cada pregunta y los colores guardados. */
export type ColoresDelContexto = Pick<ContextoDeBloque, "listas" | "paletas">;

/** Luminancia relativa de un `#RRGGBB` (WCAG), de 0 a 1. */
function luminancia(hex: string): number {
  const canal = (i: number) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * canal(1) + 0.7152 * canal(3) + 0.0722 * canal(5);
}

/**
 * Color de la opción (`var(--token)`) y si es claro (la cifra encima va en tinta oscura; desde una luminancia
 * de 0.25 la tinta oscura contrasta más que la blanca), o `null` si la
 * pregunta no trae su lista o la opción no está en ella.
 */
export function opcionConColor(
  contexto: ColoresDelContexto,
  variable: string | null | undefined,
  codigo: string | null | undefined,
): { tono: string; claro: boolean } | null {
  if (!variable || codigo === null || codigo === undefined) return null;
  const l = contexto.listas?.[variable];
  if (!l || !l.opciones.includes(codigo)) return null;
  const fuera = l.noSustantivas ?? [];
  const color = coloresDeLista(contexto.paletas, l.lista, l.opciones.map((c) => ({ codigo: c, no_sustantiva: fuera.includes(c) })), l.escala)[codigo];
  return color ? { tono: `var(${color.token})`, claro: luminancia(color.hex) > 0.25 } : null;
}

/** `var(--token)` del color de la opción, o `null` (ver `opcionConColor`). */
export function colorDeOpcion(contexto: ColoresDelContexto, variable: string | null | undefined, codigo: string | null | undefined): string | null {
  return opcionConColor(contexto, variable, codigo)?.tono ?? null;
}

/**
 * ¿El analista eligió colores para la lista de la pregunta? Los bloques de un solo tono
 * (barras, mapa de calor, radar, una línea, tabla) solo pintan por opción entonces; los
 * que ya distinguen opciones por color (dona, escala, cruce) lo hacen siempre.
 */
export function conColoresElegidos(contexto: ContextoDeBloque, variable: string | null | undefined): boolean {
  if (!variable) return false;
  const l = contexto.listas?.[variable];
  return !!l && tieneColoresPropios(contexto.paletas, l.lista);
}

/**
 * Color de la opción que muestra un bloque de un solo tono (mapa de calor, radar, una línea): el de la lista de
 * su pregunta cuando el analista eligió colores para ella y la cifra es una opción; si no, `null`.
 */
export function colorDeLaCifra(contexto: ContextoDeBloque, variable: string | null | undefined, codigo: string | null): string | null {
  return codigo !== null && conColoresElegidos(contexto, variable) ? colorDeOpcion(contexto, variable, codigo) : null;
}
