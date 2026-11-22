/**
 * Ficha técnica y casos del estudio en el paquete publicado (contrato E3, sección 16).
 *
 *   indice.ficha                  "ficha.json" si el paquete trae la ficha del estudio; null si no
 *   indice.resumen.casos          casos de la base predeterminada, sin filtro
 *   indice.resumen.casos_por_base con varias bases, `{base_datos, casos}` por base (códigos b1, b2)
 *   ficha.json                    `{resultado: <resultado del bloque Ficha técnica>}`; su `.js` hermano la deja
 *                                 en `window.__TABLERO_DATOS["ficha.json"]`, como los demás datos
 *
 * Se lee de forma defensiva sobre el índice crudo: un paquete anterior no trae esos campos y sigue abriendo.
 *
 * Archivo puro: sin React, sin `src/api`, `src/lib` ni `src/components`.
 */

import { normalizarResultado } from "../features/dashboard/tablero/modelo/normalizar";
import type { Resultado } from "../features/dashboard/tablero/modelo/tipos";

/** Lo que el paquete publica del estudio completo. */
export type EstudioDelPaquete = {
  /** Ruta de la ficha técnica en el paquete, o `null` si no la trae (paquete anterior o sin láminas que la pidan). */
  ficha: string | null;
  /** Casos de la base predeterminada sin filtro; `null` si no se publican o el paquete no los trae. */
  casos: number | null;
  /** Casos por código de base (`b1`, `b2`); vacío con una sola base o en un paquete anterior. */
  casosPorBase: Readonly<Record<string, number>>;
};

/** Un paquete anterior a la sección 16: sin ficha propia ni casos en el índice. */
export const ESTUDIO_SIN_DATOS: EstudioDelPaquete = { ficha: null, casos: null, casosPorBase: {} };

const esObjeto = (x: unknown): x is Record<string, unknown> => typeof x === "object" && x !== null && !Array.isArray(x);
// R puede escribir un escalar como lista de largo 1.
const escalar = (x: unknown): unknown => (Array.isArray(x) && x.length === 1 ? x[0] : x);
const texto = (x: unknown): string | null => {
  const v = escalar(x);
  return typeof v === "string" && v.trim() ? v.trim() : null;
};
const casos = (x: unknown): number | null => {
  const v = escalar(x);
  return typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null;
};

/** Ficha y casos del estudio según el índice crudo del paquete. Lo ausente o mal formado se lee como no publicado. */
export function estudioDelIndice(crudo: unknown): EstudioDelPaquete {
  if (!esObjeto(crudo)) return ESTUDIO_SIN_DATOS;
  const resumen = esObjeto(crudo.resumen) ? crudo.resumen : {};
  const porBase: Record<string, number> = {};
  for (const item of Array.isArray(resumen.casos_por_base) ? resumen.casos_por_base : []) {
    if (!esObjeto(item)) continue;
    const base = texto(item.base_datos);
    const n = casos(item.casos);
    if (base !== null && n !== null) porBase[base] = n;
  }
  return { ficha: texto(crudo.ficha), casos: casos(resumen.casos), casosPorBase: porBase };
}

/**
 * Casos del estudio de una base, tal como los publica el índice: los de esa base con varias bases y, en la
 * predeterminada, `resumen.casos`. `null` si el paquete no los trae.
 */
export function casosDeLaBase(estudio: EstudioDelPaquete | undefined, base: string, predeterminada: string): number | null {
  const e = estudio ?? ESTUDIO_SIN_DATOS;
  return e.casosPorBase[base] ?? (base === predeterminada ? e.casos : null);
}

/** El resultado de la ficha técnica a partir del contenido de `ficha.json`. */
export function resultadoDeLaFicha(crudo: unknown): Resultado | null {
  if (!esObjeto(crudo)) throw new Error("La ficha técnica del paquete no tiene la forma esperada.");
  return normalizarResultado(crudo.resultado);
}
