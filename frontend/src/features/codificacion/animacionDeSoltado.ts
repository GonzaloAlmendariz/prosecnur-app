import { defaultDropAnimation, type DropAnimation } from "@dnd-kit/core";

// Animación de soltado del fantasma de arrastre (`<DragOverlay dropAnimation>`). dnd-kit pide la duración y la curva
// en JS, no por variables CSS: por eso van literales. 160 ms es `--motion-dur-fast` y la curva es
// `--motion-ease-out` (cubic-bezier(0.23, 1, 0.32, 1)); si cambian esos tokens, se cambian aquí.
const DURACION_DE_SOLTADO_MS = 160;
const CURVA_DE_SOLTADO = "cubic-bezier(0.23, 1, 0.32, 1)";

/** Con movimiento reducido el fantasma se retira de golpe (`null`); si no, vuelve a su sitio en un cuadro corto. */
export function animacionDeSoltado(
  reducido: boolean = typeof window !== "undefined"
    && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches),
): DropAnimation | null {
  if (reducido) return null;
  return { ...defaultDropAnimation, duration: DURACION_DE_SOLTADO_MS, easing: CURVA_DE_SOLTADO };
}
