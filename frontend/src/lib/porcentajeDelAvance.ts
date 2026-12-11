/**
 * El avance contra la meta con un decimal, igual en las cabeceras de Monitoreo, en Avance y en el Home
 * (decisión del mapa de Monitoreo, T8): 226 de 400 es "56.5 %" en los tres lugares.
 * Se multiplica antes de dividir para no arrastrar el error de coma flotante (56.49999…).
 */
export function porcentajeDelAvance(parte: number, total: number): string | null {
  if (!(total > 0) || !Number.isFinite(parte)) return null;
  return decimalDelAvance(Math.round((parte * 1000) / total) / 10);
}

/** Un porcentaje ya calculado, con un decimal y espacio antes del signo. */
export function decimalDelAvance(valor: number): string {
  return `${valor.toLocaleString("es-PE", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} %`;
}
