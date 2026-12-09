// Cifra "N de M casos en la base limpia" de la banda de Procesamiento.
//
// Fuente única: la cadena de casos del cierre de Validación
// (`GET /api/validacion/v2/limpieza`, campo `cierre.cadena_casos`), la misma que
// pinta la franja de la pestaña Cierre. Grano: caso (fila de respuesta) de la
// base activa. Denominador: casos recibidos en esa base. Numerador: los que
// quedan tras retirar pruebas, reglas de carga, casos fuera de la auditoría y
// exclusiones de limpieza.
//
// No es el universo de Analítica ("Qué casos cuentan" en Carga), que filtra
// además por una condición del estudio. La banda no mezcla las dos definiciones:
// si la cadena no trae las dos cifras, la pieza no se dibuja.

import type { CadenaDeCasos } from "../../../api/validacionCierre";
import { formatoConteo } from "../../../lib/formatoNumero";

export type CasosQueCuentan = {
  cuentan: number;
  recibidos: number;
  /** "112" */
  cuentanTexto: string;
  /** "de 115 casos en la base limpia" (es `deRecibidos` + " " + `cola`). */
  resto: string;
  /** "de 115": la proporción, que la banda apretada conserva. */
  deRecibidos: string;
  /** "casos en la base limpia" o, con la base abierta, "casos quedarían en la base limpia". */
  cola: string;
  /** Para `title` y lector de pantalla: qué mide la cifra y sobre qué base. */
  detalle: string;
};

export function casosQueCuentan(cadena: CadenaDeCasos | null | undefined): CasosQueCuentan | null {
  if (!cadena) return null;
  const { cuentan, recibidos } = cadena;
  if (cuentan === null || recibidos === null) return null;
  // Sin casos recibidos no hay nada que contar: "0 de 0" se leería como una base revisada.
  if (recibidos <= 0 || cuentan < 0 || cuentan > recibidos) return null;
  const cuentanTexto = formatoConteo(cuentan);
  const recibidosTexto = formatoConteo(recibidos);
  // "Cuentan" queda reservado al universo de análisis de Analítica ("Qué casos cuentan"): esta
  // cifra es la base limpia, así que dice eso. El sustantivo concuerda con los recibidos.
  // Solo una base cerrada tiene base limpia; antes la cifra es lo que quedaría al cerrar.
  const cerrada = cadena.momento === "al_cerrar";
  const deRecibidos = `de ${recibidosTexto}`;
  const cola = `${recibidos === 1 ? "caso" : "casos"} ${cerrada ? "en" : "quedarían en"} la base limpia`;
  const resto = `${deRecibidos} ${cola}`;
  const momento = cadena.momento === "prevista" ? " Vista previa: la base sigue abierta." : "";
  const cuadra = cadena.cuadra === false ? " La resta de la cadena no cuadra; revisa Validación, Cierre." : "";
  const detalle = `${cuentanTexto} de ${recibidosTexto} casos recibidos en la base activa quedan para el análisis después de la limpieza.${momento}${cuadra}`;
  return { cuentan, recibidos, cuentanTexto, resto, deRecibidos, cola, detalle };
}

/**
 * "172 casos recibidos": lo que la banda dice antes de que la auditoría abra la
 * cadena de casos. Grano: registro de la base activa tal como se cargó.
 */
export function casosRecibidos(
  n: number | null | undefined,
): { cifra: string; sustantivo: string; participio: string; cola: string; detalle: string } | null {
  if (typeof n !== "number" || !Number.isFinite(n) || n <= 0) return null;
  const cifra = formatoConteo(n);
  const sustantivo = n === 1 ? "caso" : "casos";
  const participio = n === 1 ? "recibido" : "recibidos";
  const cola = `${sustantivo} ${participio}`;
  return { cifra, sustantivo, participio, cola, detalle: `${cifra} ${cola} en la base activa. La base limpia se cuenta después de la auditoría de Validación.` };
}
