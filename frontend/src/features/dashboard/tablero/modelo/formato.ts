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

/**
 * Proporción de 0 a 1 escrita como porcentaje: 0.526 da "52.6 %". Una proporción mayor que cero que con esos decimales
 * se escribiría en cero se escribe con su tope, como en el PPT: 0.0004 da "< 0.1 %" (con 0 decimales, "< 1 %"). El cero
 * de verdad sigue siendo "0.0 %".
 */
export function formatoPorcentaje(proporcion: number | null | undefined, decimales = 1): string {
  if (!finito(proporcion)) return "";
  // Mitades hacia arriba como R (`.pulso_round_half_up`): 0.345 * 100 da 34.4999… en coma flotante y sin este paso se
  // escribía 34 % donde el PPT dice 35 %.
  const texto = formatoDecimal(Math.round(proporcion * 100 * 1e6) / 1e6, decimales);
  if (proporcion > 0 && texto === formatoDecimal(0, decimales)) return `<${ESPACIO_PORCENTAJE}${formatoDecimal(10 ** -conDecimales(decimales), decimales)}${ESPACIO_PORCENTAJE}%`;
  return `${texto}${ESPACIO_PORCENTAJE}%`;
}

/** Los decimales que de verdad se escriben (`conDecimalesFijos` los acota entre 0 y 4). */
const conDecimales = (d: number): number => Math.max(0, Math.min(4, Math.trunc(d)));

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

/** Signo de una diferencia ya calculada por R: "+", "−" o nada en cero. */
function signo(d: number): string {
  return d > 0 ? "+" : d < 0 ? "−" : "";
}

/**
 * Diferencia en puntos que R ya calculó, en proporción (`valor` menos `resto` de la tarjeta de diferencias), escrita
 * corta y en entero: 0.2512 da "+25 pts"; -0.2049 da "−20 pts"; lo que se escribe 0 va sin signo ("0 pts"). La
 * tarjeta de diferencias de Presentar usa solo esta función para sus puntos.
 */
export function formatoPuntos(d: number | null | undefined): string {
  if (!finito(d)) return "";
  const texto = formatoEntero(Math.abs(d) * 100);
  return `${texto === "0" ? "" : signo(d)}${texto} pts`;
}

/**
 * Diferencia con el total que R escribió en la celda (`diferencia`), en la
 * unidad de su escala: puntos en una proporción ("+6.9 puntos"), la unidad de
 * la escala en un promedio ("+0.12") y casos en un conteo ("+12 casos").
 */
export function formatoDiferencia(d: number | null | undefined, escala: "proporcion" | "media" | "conteo", pedidos?: number): string {
  if (!finito(d)) return "";
  const decimales = pedidos ?? 1;
  if (escala === "proporcion") {
    const texto = formatoDecimal(Math.abs(d) * 100, decimales);
    return `${signo(d)}${texto} ${texto === formatoDecimal(1, decimales) ? "punto" : "puntos"}`;
  }
  // Con los decimales de la cifra, si se dan: "10.1" y "-3.8 frente al total", no "-3.80". Sin ellos, dos.
  if (escala === "media") return `${signo(d)}${formatoDecimal(Math.abs(d), pedidos ?? 2)}`;
  return `${signo(d)}${formatoCasos(Math.abs(d))}`;
}
