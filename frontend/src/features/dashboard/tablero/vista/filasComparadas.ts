/**
 * Filas de la rejilla de la página mientras se compara (ítem 18 del checklist del Dashboard): al comparar, un bloque
 * crece en alto lo que pide su gráfico comparado y la página se alarga. Solo las filas que ocupa un bloque comparado
 * pasan a crecer con su contenido, con el alto de una fila como piso; las demás siguen fijas. Sin bloques comparados no
 * hay plantilla propia y la rejilla vuelve a `grid-auto-rows` (el tamaño declarado).
 *
 * Puro: sin React.
 */

export type PuestoEnLaRejilla = { id: string; fila: number; alto: number };

/** `grid-template-rows` de la rejilla, o `null` si ningún bloque se dibuja comparado. */
export function filasConComparados(puestos: readonly PuestoEnLaRejilla[], comparados: ReadonlySet<string>): string | null {
  const crecen = new Set<number>();
  let total = 0;
  for (const p of puestos) {
    total = Math.max(total, p.fila + p.alto);
    if (comparados.has(p.id)) for (let f = p.fila; f < p.fila + p.alto; f += 1) crecen.add(f);
  }
  if (!crecen.size) return null;
  return Array.from({ length: total }, (_, f) => (crecen.has(f) ? "minmax(var(--tb-fila), auto)" : "var(--tb-fila)")).join(" ");
}
