// Modelo puro de la restricción que se arma en la ficha (flujos 2026-12-07): qué reglas se ofrecen según el tipo de
// pregunta y la regla de fecha "hasta hoy, no más de N días atrás", que se lee y se escribe aquí.

import { matchTextRule } from "../../inspector/logic/textRules";
import { parseExpression } from "../../logic";
import { armadorQueCubre } from "../constructor/armadorQueCubre";
import { leerCuantas, mensajeCuantas } from "../../pestanas/armador/cuantasOpcionesModelo";
import { leerSolas, mensajeSolas } from "../../pestanas/armador/opcionesSolasModelo";

/** Las reglas que se arman en la ficha; las demás (condiciones, expresión) llevan a Restricciones. */
export type ModoFicha = "formato" | "rango" | "dias" | "cuantas";

export function modosEnFicha(base: string): ModoFicha[] {
  if (base === "text") return ["formato"];
  if (base === "integer" || base === "decimal") return ["rango"];
  // Solo fecha: en fecha y hora, `today()` corta a la medianoche y rechazaría la hora de hoy; esa regla va a Restricciones.
  if (base === "date") return ["dias"];
  if (base === "select_multiple") return ["cuantas"];
  return [];
}

const HASTA_HOY = /^\.\s*<=\s*today\(\)$/;
const RECIENTE = /^\.\s*<=\s*today\(\)\s+and\s+\.\s*>=\s*today\(\)\s*-\s*(\d+)$/;
const RECIENTE_AL_REVES = /^\.\s*>=\s*today\(\)\s*-\s*(\d+)\s+and\s+\.\s*<=\s*today\(\)$/;

/** `. <= today()` da `{ dias: null }`; con el límite de días, `{ dias: N }`; otra regla, `null`. */
export function leerFechaHastaHoy(raw: string): { dias: number | null } | null {
  const r = raw.trim();
  if (HASTA_HOY.test(r)) return { dias: null };
  const m = RECIENTE.exec(r) ?? RECIENTE_AL_REVES.exec(r);
  return m ? { dias: Number(m[1]) } : null;
}

export function escribirFechaReciente(dias: number | null): string {
  return dias == null ? ". <= today()" : `. <= today() and . >= today() - ${dias}`;
}

export function mensajeFechaReciente(dias: number | null): string {
  if (dias == null) return "La fecha no puede ser posterior a hoy.";
  if (dias === 1) return "La fecha debe ser de hoy o de ayer.";
  return `La fecha debe ser de hoy o de los últimos ${dias} días.`;
}

/** ¿La regla que tiene la pregunta (o la falta de una) se arma en la ficha? Si no, se lee y se edita en Restricciones. */
export function seArmaEnFicha(base: string, raw: string): boolean {
  const r = raw.trim();
  if (!r) return true;
  const cubre = armadorQueCubre(base, r);
  if (cubre === "rango" || cubre === "opciones") return true;
  if (base === "text") return !!matchTextRule(parseExpression(r));
  if (base === "date") return leerFechaHastaHoy(r) !== null;
  return false;
}

/**
 * En una selección múltiple la regla puede juntar cuántas opciones y las que van solas, y la plataforma muestra un
 * solo mensaje para las dos: se arma con las partes que quedan en la regla, no solo con la última que se aplicó.
 */
export function mensajeMultiple(constraint: string, opciones: readonly { name: string; label?: string }[]): string {
  const etiqueta = (codigo: string) => (opciones.find((o) => o.name === codigo)?.label || codigo).trim();
  return [mensajeCuantas(leerCuantas(constraint).limite), mensajeSolas(leerSolas(constraint).solas.map(etiqueta))].filter(Boolean).join(" ");
}
