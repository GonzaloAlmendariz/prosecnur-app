/**
 * Una sola forma de escribir la celda de un gráfico comparado, en todas sus formas (barras pegadas, apiladas, mapa de
 * calor, tabla, puntos, donas, radar y batería apilada; revisión del tablero publicado, F8):
 *
 * - publicable: su cifra, en porcentaje o, en un promedio, con dos decimales;
 * - base insuficiente: sus casos ("12 casos"), que es lo único que se publica de ella;
 * - sin cifra (suprimida, sin casos, error o sin celda): el guion de la casa a la vista y la causa corta ("Sin cifra",
 *   "Menos de 5 casos", "Sin casos") para el lector de pantalla y al pasar el puntero.
 *
 * `visible` es lo que se escribe en el dibujo (`null`: el guion); `lector`, lo que lee el lector de pantalla y nunca va
 * vacío. No calcula nada: escribe lo que publicó el motor.
 *
 * Archivo puro: lo prueba `escrituraDeCelda.test.ts`.
 */

import { formatoCasos } from "../../modelo/formato";
import type { Celda, MinimoCasos, Resultado } from "../../modelo/tipos";
import { causaCortaDeFila, notaDeConteo } from "../causas";

export type EscrituraDeCelda = {
  /** Lo que se escribe a la vista; `null` si va el guion. */
  visible: string | null;
  /** Lo que lee el lector de pantalla: la cifra, los casos o la causa. Nunca vacío. */
  lector: string;
  /** Por qué no hay porcentaje (para el `title`); `null` en una celda publicable. */
  causa: string | null;
};

/** Texto de una celda sin celda en el resultado (el grupo no trae esa respuesta). */
export const SIN_CIFRA = "Sin cifra";

export function escrituraDeCelda(c: Celda | null | undefined, r: Resultado | null, minimo: MinimoCasos, cifra: (v: number) => string): EscrituraDeCelda {
  if (c && c.estado === "publicable" && c.valor !== null) {
    const t = cifra(c.valor);
    return { visible: t, lector: t, causa: null };
  }
  if (c && c.estado === "base_insuficiente" && c.n !== null) {
    const t = formatoCasos(c.n);
    return { visible: t, lector: t, causa: notaDeConteo(minimo) };
  }
  const causa = c && r ? causaCortaDeFila(c, r, minimo) : SIN_CIFRA;
  return { visible: null, lector: causa, causa };
}
