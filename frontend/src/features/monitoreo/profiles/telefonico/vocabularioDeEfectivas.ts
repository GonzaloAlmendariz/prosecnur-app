/**
 * Una palabra por paso de la cadena que va de la plataforma a la meta, la
 * misma en Fuentes, Llave, Respuestas, Supervisión y Avance:
 *
 *   envíos válidos (pasan el filtro de efectiva)
 *   − envíos repetidos  = únicos por código
 *   − fuera de la base  = efectivas (con caso en la base; cuentan para la meta)
 *
 * Antes las cuatro cifras se llamaban "efectivas" y cada vista mostraba una
 * distinta (QA 2026-11-16: 229, 228, 226 y "Únicas por código" sobre 226).
 */
export const PASO_DE_EFECTIVAS = {
  recibidos: "Recibidos en la plataforma",
  validos: "Envíos válidos",
  unicos: "Únicos por código",
  efectivas: "Efectivas",
} as const;

export const DETALLE_DE_EFECTIVAS = {
  unicos: "Un envío por código",
  efectivas: "Con caso en la base, cuentan para la meta",
} as const;

/** "1 envío válido", "229 envíos válidos". */
export function enviosValidos(cantidad: number, fmt: (valor: number) => string) {
  return `${fmt(cantidad)} ${cantidad === 1 ? "envío válido" : "envíos válidos"}`;
}
