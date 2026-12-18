/**
 * Opciones residuales de una lista de barras: "Otros", "No sabe" y "No responde" (manual de estética del tablero,
 * sección 3, regla 6). Van al final de la lista y en el gris residual (`--pulso-tablero-cat-residual`).
 *
 * No hay un detector nuevo: se reúsa lo que ya decide el motor.
 * - Las no sustantivas de la pregunta (`listas[variable].noSustantivas`, que vienen de `no_sustantiva` de la fuente y
 *   las marca `.tablero_opciones_no_sustantivas` en R): "No sabe", "No responde", los códigos especiales.
 * - La agrupación "Otros" que suma R (`_otros`, `grupos.ts`).
 * - Una opción con rótulo de residual con contenido ("Otro", "Otros", "Ninguna de las anteriores"). R no la marca como
 *   no sustantiva fuera de una escala porque es una respuesta; aquí solo se mueve al final y se pinta en gris. El patrón
 *   es el de `.TABLERO_RESIDUALES_DE_CONTENIDO` (`api/R/dashboard_tablero_resolver.R`), sobre el rótulo en minúsculas y
 *   sin tildes.
 *
 * Puro: sin React. No toca ninguna cifra.
 */

import type { ContextoDeBloque } from "../modelo/contratoVista";
import type { Celda } from "../modelo/tipos";
import { ID_OTROS } from "./grupos";

/** El mismo patrón que `.TABLERO_RESIDUALES_DE_CONTENIDO` en R. */
export const ROTULO_RESIDUAL = /^(otr[oa]s?|ningun[oa] de (los|las) (anteriores|opciones))\b/;

/** Rótulo comparable: minúsculas, sin tildes y sin espacios a los lados. */
function comparable(rotulo: string): string {
  return rotulo.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
}

/** Códigos no sustantivos de la pregunta del bloque, según la lista que trae el contexto. */
export function noSustantivasDe(contexto: Pick<ContextoDeBloque, "listas">, variable: string | null): ReadonlySet<string> {
  if (!variable) return new Set();
  return new Set(contexto.listas?.[variable]?.noSustantivas ?? []);
}

/** ¿La fila es una opción residual? */
export function esResidual(celda: Pick<Celda, "codigo" | "etiqueta">, noSustantivas: ReadonlySet<string>): boolean {
  if (celda.codigo === ID_OTROS) return true;
  if (celda.codigo !== null && noSustantivas.has(celda.codigo)) return true;
  return ROTULO_RESIDUAL.test(comparable(celda.etiqueta ?? ""));
}

/**
 * Las filas con las residuales al final. Las demás no se mueven. Las residuales van en el orden del formulario cuando
 * se pasa (`formulario`, las mismas filas antes de ordenar), como en Gráficos y Analítica (`.orden_por_frecuencia_idx`):
 * "Otro" antes que "No sabe" aunque tenga menos casos. Sin él, en el orden en que venían.
 */
export function residualesAlFinal<T extends Pick<Celda, "codigo" | "etiqueta">>(filas: readonly T[], noSustantivas: ReadonlySet<string>, formulario?: readonly T[]): T[] {
  const sustantivas: T[] = [];
  const residuales: T[] = [];
  for (const f of filas) (esResidual(f, noSustantivas) ? residuales : sustantivas).push(f);
  if (formulario) residuales.sort((a, b) => formulario.indexOf(a) - formulario.indexOf(b));
  return [...sustantivas, ...residuales];
}
