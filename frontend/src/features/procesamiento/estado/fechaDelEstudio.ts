// Fechas cortas de Estado del estudio: "9 nov", y con el año cuando no es el
// actual ("9 nov 2025").

import * as formatoFecha from "../../../lib/formatoFecha";

/** El instante de una marca del motor ("2026-11-09T14:00:00Z"); `null` si no es una fecha. */
export function instanteDe(valor: unknown): number | null {
  if (typeof valor !== "string") return null;
  const limpio = valor.trim();
  if (!limpio || limpio === "NA") return null;
  // Un día sin hora es ese día en la zona del usuario, no la medianoche UTC (que en Lima es la víspera).
  const dia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(limpio);
  if (dia) return new Date(Number(dia[1]), Number(dia[2]) - 1, Number(dia[3])).getTime();
  const ms = Date.parse(limpio);
  return Number.isFinite(ms) ? ms : null;
}

/** "9 nov", o "9 nov 2025" si el año no es el de `hoy`. `null` si no es una fecha. */
export function fechaCorta(valor: unknown, hoy: Date = formatoFecha.reloj.hoy()): string | null {
  const ms = instanteDe(valor);
  if (ms === null) return null;
  return formatoFecha.fechaCorta(new Date(ms), hoy);
}
