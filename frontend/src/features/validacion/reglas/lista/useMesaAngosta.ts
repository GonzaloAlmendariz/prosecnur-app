/**
 * La mesa de Reglas en su régimen angosto (hasta 1100 de ventana): el ancho de
 * la superficie de la mesa por debajo del corte de `mesa-procesamiento.css`
 * (`@container mesa-pestana (max-width: 979px)`). Se mide la superficie, no la
 * ventana, igual que el CSS: la misma mesa vive junto a un riel o sin él.
 *
 * Con la mesa angosta la ficha de la regla se abre en un Sideover y la mesa
 * queda en dos columnas, Familias y la lista.
 *
 * X5 (H4): al pasar de 1366 a 1024 sin recargar la mesa seguía en régimen
 * ancho. Cada medida vuelve a buscar la superficie montada (si la mesa se
 * volvió a montar, se observa la nueva) y, además del ResizeObserver, la
 * medida corre al cambiar el tamaño de la ventana.
 */
import { useLayoutEffect, useState } from "react";

/** El ancho de la superficie desde el que la mesa de tres columnas cabe. */
export const ANCHO_MINIMO_DE_TRES_COLUMNAS = 980;

const SUPERFICIE = ".pulso-mesa-pestana-superficie";

export function esMesaAngosta(ancho: number): boolean {
  return ancho > 0 && ancho < ANCHO_MINIMO_DE_TRES_COLUMNAS;
}

/**
 * `marca` es la ref de callback de un elemento dentro de la mesa; devuelve si
 * la superficie es angosta. Si la mesa se vuelve a montar, la marca nueva
 * vuelve a enganchar la medida.
 */
export function useMesaAngosta(): { marca: (nodo: HTMLElement | null) => void; angosta: boolean } {
  const [nodo, marca] = useState<HTMLElement | null>(null);
  const [angosta, setAngosta] = useState(false);
  useLayoutEffect(() => {
    if (!nodo) return;
    const observador = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(() => medir());
    let observada: HTMLElement | null = null;
    function medir() {
      const superficie = nodo?.isConnected ? nodo.closest<HTMLElement>(SUPERFICIE) : null;
      if (superficie !== observada) {
        if (observada) observador?.unobserve(observada);
        if (superficie) observador?.observe(superficie);
        observada = superficie;
      }
      if (superficie) setAngosta(esMesaAngosta(superficie.getBoundingClientRect().width));
    }
    medir();
    window.addEventListener("resize", medir);
    return () => {
      window.removeEventListener("resize", medir);
      observador?.disconnect();
    };
  }, [nodo]);
  return { marca, angosta };
}
