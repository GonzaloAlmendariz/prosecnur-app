/**
 * ¿El sistema pide menos movimiento? Lo usa quien no recibe `movimientoReducido`
 * por props. Los bloques lo leen de su contexto (`contexto.movimientoReducido`).
 */
export function prefiereMenosMovimiento(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}
