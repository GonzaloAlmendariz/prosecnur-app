/**
 * Cifras del tablero escritas con la convención es-PE: coma de millares y punto
 * decimal ("1,283", "52.6 %"). Copia pura de las reglas de `lib/formatoNumero`,
 * que la superficie publicada no puede importar (ADR 0151 §11).
 *
 * Aquí solo se escribe lo que R ya calculó: ninguna función suma, divide ni
 * redondea una cifra para publicarla. `valor` llega como proporción de 0 a 1
 * (escala `proporcion`) y se escribe como porcentaje multiplicándolo por 100.
 *
 * El signo de porcentaje va separado por un espacio duro, para que "52.6 %"
 * nunca se parta en dos líneas.
 *
 * Archivo puro: sin React, sin `src/lib`, `src/api` ni `src/components`.
 */

const LOCALE = "es-PE";
/** Espacio duro entre la cifra y su signo de porcentaje. */
export const ESPACIO_PORCENTAJE = " ";

const enteros = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const fijos = new Map<number, Intl.NumberFormat>();

function conDecimalesFijos(digitos: number): Intl.NumberFormat {
  const clave = Math.max(0, Math.min(4, Math.trunc(digitos)));
  let fmt = fijos.get(clave);
  if (!fmt) {
    fmt = new Intl.NumberFormat(LOCALE, { minimumFractionDigits: clave, maximumFractionDigits: clave });
    fijos.set(clave, fmt);
  }
  return fmt;
}

function finito(x: number | null | undefined): x is number {
  return typeof x === "number" && Number.isFinite(x);
}

/** Conteo entero: 1283 da "1,283". Sin dato, cadena vacía (nunca un cero). */
export function formatoEntero(n: number | null | undefined): string {
  return finito(n) ? enteros.format(Math.round(n)) : "";
}

/** Cifra con decimales fijos: (34.456, 1) da "34.5"; (1234.5, 2) da "1,234.50". */
export function formatoDecimal(x: number | null | undefined, decimales = 1): string {
  return finito(x) ? conDecimalesFijos(decimales).format(x) : "";
}

/** Proporción de 0 a 1 escrita como porcentaje: 0.526 da "52.6 %". */
export function formatoPorcentaje(proporcion: number | null | undefined, decimales = 1): string {
  return finito(proporcion) ? `${formatoDecimal(proporcion * 100, decimales)}${ESPACIO_PORCENTAJE}%` : "";
}

/** Sustantivo concordado con el número: (1, "caso") da "caso"; (2, "caso") da "casos". */
export function plural(n: number, singular: string, enPlural = `${singular}s`): string {
  return Math.abs(Math.round(n)) === 1 ? singular : enPlural;
}

/** Conteo con su sustantivo: 1 da "1 caso"; 1283 da "1,283 casos". */
export function formatoCasos(n: number | null | undefined): string {
  return finito(n) ? `${formatoEntero(n)} ${plural(n, "caso")}` : "";
}

/** Conteo y porcentaje juntos, como pide la redacción del repo: "421 (52.6 %)". */
export function formatoConteoYPorcentaje(n: number | null | undefined, proporcion: number | null | undefined, decimales = 1): string {
  if (!finito(n)) return "";
  return finito(proporcion) ? `${formatoEntero(n)} (${formatoPorcentaje(proporcion, decimales)})` : formatoEntero(n);
}

/** Ancho de dibujo de una proporción, de 0 a 100, acotado. Es geometría del dibujo y no se publica. */
export function anchoDeDibujo(proporcion: number | null | undefined, maximo: number): number {
  if (!finito(proporcion) || !finito(maximo) || maximo <= 0) return 0;
  return Math.max(0, Math.min(100, (proporcion / maximo) * 100));
}
