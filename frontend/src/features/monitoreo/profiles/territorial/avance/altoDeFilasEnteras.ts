import { useLayoutEffect, useRef } from "react";

/**
 * Alto de las primeras tarjetas que caben enteras bajo un tope: la suma de sus
 * alturas más la separación entre ellas. Siempre deja al menos una a la vista,
 * aunque sola pase del tope; sin tarjetas devuelve el tope.
 */
export function altoDeFilasEnteras(alturas: readonly number[], separacion: number, tope: number): number {
  if (!alturas.length) return tope;
  let acumulado = alturas[0];
  for (let i = 1; i < alturas.length; i += 1) {
    const siguiente = acumulado + separacion + alturas[i];
    if (siguiente > tope) break;
    acumulado = siguiente;
  }
  return acumulado;
}

/**
 * Fija en el contenedor la variable `--mon-falt-alto` con el alto de sus
 * primeras tarjetas enteras bajo `tope`, y la recalcula cuando cambian ellas o
 * el contenedor. El contenedor desplaza el resto; nunca asoma una tarjeta a medias.
 */
export function useAltoDeFilasEnteras<T extends HTMLElement>(clave: unknown, tope: number) {
  const ref = useRef<T>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ajustar = () => {
      const separacion = parseFloat(getComputedStyle(el).rowGap) || 0;
      const alturas = Array.from(el.children).map((hijo) => (hijo as HTMLElement).offsetHeight);
      const alto = altoDeFilasEnteras(alturas, separacion, tope);
      el.style.setProperty("--mon-falt-alto", `${Math.ceil(alto)}px`);
    };
    ajustar();
    if (typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(ajustar);
    for (const hijo of Array.from(el.children)) observador.observe(hijo);
    return () => observador.disconnect();
  }, [clave, tope]);
  return ref;
}
