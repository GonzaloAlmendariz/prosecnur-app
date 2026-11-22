/**
 * Filas que se reacomodan a su posición nueva cuando cambia el orden (diseño, sección
 * 6: "las barras se reacomodan"). Mide por layout (`offsetTop` contra el contenedor),
 * nunca con `getBoundingClientRect`, que incluiría una animación en curso, y anima
 * con transform (Web Animations). Solo anima un reorden puro: si entran o salen
 * filas, las demás se acomodan sin animar. Con movimiento reducido, no anima.
 *
 * Para el carril B: `const filas = useRef(new Map<string, HTMLElement>());`,
 * registra cada fila con `ref={(el) => el ? filas.current.set(codigo, el) : filas.current.delete(codigo)}`
 * y llama `useReordenFilas(filas, celdas.map((c) => c.codigo), contexto.movimientoReducido)`.
 */

import { useLayoutEffect, useRef, type MutableRefObject } from "react";

import { curvaDeToken, duracionDeToken } from "../../modelo/movimiento";

export function useReordenFilas(filas: MutableRefObject<Map<string, HTMLElement>>, orden: readonly string[], reducido: boolean): void {
  const antes = useRef(new Map<string, number>());
  const firma = orden.join("\u0001");
  useLayoutEffect(() => {
    const ahora = new Map<string, number>();
    filas.current.forEach((el, clave) => ahora.set(clave, el.offsetTop));
    const mismas = ahora.size === antes.current.size && [...ahora.keys()].every((k) => antes.current.has(k));
    if (!reducido && mismas) {
      const duracion = duracionDeToken("--motion-dur-base", 220) + 80;
      const curva = curvaDeToken("--motion-ease-out");
      filas.current.forEach((el, clave) => {
        const desde = antes.current.get(clave);
        const hasta = ahora.get(clave);
        if (desde === undefined || hasta === undefined || Math.abs(desde - hasta) < 0.5 || typeof el.animate !== "function") return;
        el.animate([{ transform: `translateY(${desde - hasta}px)` }, { transform: "translateY(0)" }], { duration: duracion, easing: curva });
      });
    }
    antes.current = ahora;
  }, [firma, filas, reducido]);
}
