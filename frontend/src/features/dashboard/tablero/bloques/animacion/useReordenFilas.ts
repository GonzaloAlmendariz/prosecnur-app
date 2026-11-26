/**
 * Filas que se reacomodan a su posición nueva cuando cambia el orden (diseño, sección
 * 6: "las barras se reacomodan"). Mide por layout (`offsetTop` contra el contenedor),
 * nunca con `getBoundingClientRect`, que incluiría una animación en curso, y anima
 * con transform (Web Animations). Solo anima un reorden puro: si entran o salen
 * filas, las demás se acomodan sin animar. La fila que baja se atenúa durante el cruce para que sus rótulos no se
 * monten sobre los de la que sube. Con movimiento reducido no anima ni mide: leer el lugar de cada fila obliga al
 * navegador a componer la página en ese instante, y el panel de tipos monta una docena de miniaturas a la vez.
 *
 * Para el carril B: `const filas = useRef(new Map<string, HTMLElement>());`,
 * registra cada fila con `ref={(el) => el ? filas.current.set(codigo, el) : filas.current.delete(codigo)}`
 * y llama `useReordenFilas(filas, celdas.map((c) => c.codigo), contexto.movimientoReducido)`.
 */

import { useLayoutEffect, useRef, type MutableRefObject } from "react";

import { curvaDeToken, duracionDeToken } from "../../modelo/movimiento";
import { ritmoDe } from "./viaje";

export type OpcionesDelReorden = {
  /**
   * También cuando entran o salen filas: las que siguen se desplazan desde su lugar anterior y las nuevas aparecen en el
   * suyo (la lista del mapa, que muestra las primeras áreas y puede cambiar cuáles son). De partida, solo un reorden puro.
   */
  conEntradas?: boolean;
};

type Lugar = { x: number; y: number };

/** Opacidad de una fila que baja mientras cruza a otra. */
export const OPACIDAD_AL_BAJAR = 0.35;

export function useReordenFilas(filas: MutableRefObject<Map<string, HTMLElement>>, orden: readonly string[], reducido: boolean, opciones: OpcionesDelReorden = {}): void {
  const antes = useRef(new Map<string, Lugar>());
  const firma = orden.join("\u0001");
  const conEntradas = opciones.conEntradas === true;
  useLayoutEffect(() => {
    if (reducido) {
      // Sin lugares anteriores: si el movimiento vuelve, el primer orden se pinta sin animar.
      antes.current = new Map();
      return;
    }
    const ahora = new Map<string, Lugar>();
    // Por layout: `offsetLeft` y `offsetTop` no incluyen el desplazamiento de una animación en curso.
    filas.current.forEach((el, clave) => ahora.set(clave, { x: el.offsetLeft, y: el.offsetTop }));
    const mismas = ahora.size === antes.current.size && [...ahora.keys()].every((k) => antes.current.has(k));
    const quieto = reducido || (typeof document !== "undefined" && filas.current.size > 0 && [...filas.current.values()][0].closest('[data-movimiento="reducido"]') !== null);
    if (!quieto && (mismas || conEntradas)) {
      // En Presentar, el ritmo del recorrido, el mismo de la barra y su cifra; en la página, el de siempre.
      const primera = [...filas.current.values()][0] ?? null;
      const enEscena = primera?.closest(".tb-esc") ?? null;
      const ritmo = enEscena ? ritmoDe(enEscena) : null;
      const duracion = ritmo ? ritmo.duracion : duracionDeToken("--motion-dur-base", 220) + 80;
      const curva = ritmo ? `cubic-bezier(${ritmo.puntos.join(", ")})` : curvaDeToken("--motion-ease-out");
      filas.current.forEach((el, clave) => {
        const desde = antes.current.get(clave);
        const hasta = ahora.get(clave);
        if (typeof el.animate !== "function") return;
        // Una fila que entra aparece en su lugar mientras las demás se acomodan: no se monta de golpe sobre la que pasa.
        if (desde === undefined && conEntradas && antes.current.size > 0) {
          el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: duracion, easing: curva });
          return;
        }
        if (desde === undefined || hasta === undefined) return;
        const dx = desde.x - hasta.x;
        const dy = desde.y - hasta.y;
        if (Math.abs(dx) < 0.5 && Math.abs(dy) < 0.5) return;
        // En una sola columna, solo vertical; en la lista de dos columnas, también de lado.
        const marcos = Math.abs(dx) < 0.5 ? [{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }] : [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: "translate(0, 0)" }];
        el.animate(marcos, { duration: duracion, easing: curva });
        // La que baja se atenúa durante el cruce: sus rótulos no se montan sobre los de la que sube, que queda entera.
        if (dy < -0.5) el.animate([{ opacity: 1 }, { opacity: OPACIDAD_AL_BAJAR, offset: 0.35 }, { opacity: OPACIDAD_AL_BAJAR, offset: 0.65 }, { opacity: 1 }], { duration: duracion, easing: "linear" });
      });
    }
    antes.current = ahora;
  }, [firma, filas, reducido, conEntradas]);
}
