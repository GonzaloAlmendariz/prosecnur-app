import { defaultDropAnimation, defaultDropAnimationSideEffects, type DropAnimation, type DropAnimationFunction } from "@dnd-kit/core";

// Animación de soltado del fantasma de arrastre (`<DragOverlay dropAnimation>`). dnd-kit pide la duración y la curva
// en JS, no por variables CSS: por eso van literales. 160 ms es `--motion-dur-fast`, 220 ms es `--motion-dur-base`
// y la curva es `--motion-ease-out` (cubic-bezier(0.23, 1, 0.32, 1)); si cambian esos tokens, se cambian aquí.
const DURACION_DE_SOLTADO_MS = 160;
export const DURACION_HACIA_EL_DESTINO_MS = 220;
const CURVA_DE_SOLTADO = "cubic-bezier(0.23, 1, 0.32, 1)";
/** El fantasma sale levantado a 1.03 (arrastreMovimiento.css) y llega a 0.6: el contenedor se encoge lo que falta. */
const ESCALA_AL_LLEGAR = 0.6 / 1.03;

/** Lo mínimo que se guarda del destino: su rectángulo en la ventana, tal como lo mide dnd-kit en `over.rect`. */
export type RectDelDestino = { left: number; top: number; width: number; height: number };

function movimientoReducido(): boolean {
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/** Con movimiento reducido el fantasma se retira de golpe (`null`); si no, vuelve a su sitio en un cuadro corto. */
export function animacionDeSoltado(reducido: boolean = movimientoReducido()): DropAnimation | null {
  if (reducido) return null;
  return { ...defaultDropAnimation, duration: DURACION_DE_SOLTADO_MS, easing: CURVA_DE_SOLTADO };
}

const trasladar = (x: number, y: number, escala: number) => `translate3d(${x}px, ${y}px, 0) scale(${escala})`;

function animar(nodo: HTMLElement, cuadros: Keyframe[], duracion: number, alTerminar: () => void): Promise<void> {
  if (typeof nodo.animate !== "function") {
    alTerminar();
    return Promise.resolve();
  }
  const animacion = nodo.animate(cuadros, { duration: duracion, easing: CURVA_DE_SOLTADO, fill: "forwards" });
  return new Promise((resolver) => {
    animacion.onfinish = () => {
      alTerminar();
      resolver();
    };
  });
}

/**
 * El soltado del fantasma con destino. Si se soltó sobre un destino válido (`leerDestino` devuelve su
 * rectángulo), el fantasma viaja al centro del destino mientras se encoge y se funde, en 220 ms. Si se soltó
 * fuera (`null`), vuelve a su fila de origen en 160 ms, como `defaultDropAnimation`. Con movimiento reducido no
 * anima. La preferencia y el destino se leen al soltar, no al pintar: la función es la misma durante todo el arrastre.
 */
export function animacionDeSoltadoHaciaElDestino(
  leerDestino: () => RectDelDestino | null,
  reducido: () => boolean = movimientoReducido,
): DropAnimationFunction {
  return (argumentos) => {
    const { active, dragOverlay, transform } = argumentos;
    const destino = leerDestino();
    if (reducido()) return;
    if (destino) {
      const alCentro = {
        x: transform.x + (destino.left + destino.width / 2) - (dragOverlay.rect.left + dragOverlay.rect.width / 2),
        y: transform.y + (destino.top + destino.height / 2) - (dragOverlay.rect.top + dragOverlay.rect.height / 2),
      };
      return animar(
        dragOverlay.node,
        [
          { transform: trasladar(transform.x, transform.y, 1), opacity: 1 },
          { transform: trasladar(alCentro.x, alCentro.y, ESCALA_AL_LLEGAR), opacity: 0 },
        ],
        DURACION_HACIA_EL_DESTINO_MS,
        () => undefined,
      );
    }
    const alOrigen = {
      x: transform.x - (dragOverlay.rect.left - active.rect.left),
      y: transform.y - (dragOverlay.rect.top - active.rect.top),
    };
    // La fila de origen espera oculta mientras el fantasma vuelve, como en el soltado por defecto de dnd-kit.
    const limpiar = defaultDropAnimationSideEffects({ styles: { active: { opacity: "0" } } })(argumentos);
    return animar(
      dragOverlay.node,
      [{ transform: trasladar(transform.x, transform.y, 1) }, { transform: trasladar(alOrigen.x, alOrigen.y, 1) }],
      DURACION_DE_SOLTADO_MS,
      () => limpiar?.(),
    );
  };
}
