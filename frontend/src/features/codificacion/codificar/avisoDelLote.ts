// El aviso que sale al asignar respuestas a un código en Codificar. Puro.

import type { RespuestaUnica } from "../../../api/codificacion";
import { formatoConteo } from "../../../lib/formatoNumero";

/**
 * Cuántas respuestas recibe un código al asignar, contadas como en la cabecera ("15 de 120 respuestas con código"):
 * un texto que se repite cuenta sus veces. El aviso decía "1 respuesta" por un texto repetido 15 veces.
 */
export function avisoDelLote(claves: readonly string[], respuestas: readonly RespuestaUnica[]): string {
  const veces = new Map(respuestas.map((r) => [r.texto_normalizado, r.frecuencia]));
  const total = claves.reduce((suma, c) => suma + (veces.get(c) ?? 1), 0);
  const cuenta = total === 1 ? "1 respuesta" : `${formatoConteo(total)} respuestas`;
  if (claves.length === 1 || total === claves.length) return cuenta;
  return `${cuenta} (${formatoConteo(claves.length)} textos)`;
}
