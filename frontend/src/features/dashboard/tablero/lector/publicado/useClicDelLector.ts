/**
 * Clic en una categoría de un bloque del lector (E5). Los bloques ya avisan qué
 * categoría tiene el puntero (`alResaltar` al entrar y salir de una barra, un
 * arco o una celda); un clic dentro de la celda de ese bloque fija esa misma
 * categoría. Así el clic resalta sin que cada bloque declare otro manejador.
 *
 * Es el puente mientras los bloques no llaman a `alClicEnCategoria` por su cuenta
 * (que suma Enter con el teclado, carril B). Ignora los clics en controles
 * (botones, enlaces, campos) y fuera de una celda de bloque. Ctrl o Cmd resalta
 * aunque el bloque filtre a otros. Sin dependencias de la app.
 */

import { useEffect, useRef, type RefObject } from "react";
import type { Resaltado } from "../../modelo/contratoVista";

export type ClicEnCategoria = (origen: string, categoria: NonNullable<Resaltado>, conModificador: boolean) => void;

/** El bloque de origen de un clic, o `null` si no cae en una categoría de un bloque. */
export function origenDelClic(destino: EventTarget | null): string | null {
  if (!(destino instanceof Element)) return null;
  if (destino.closest("button, a, input, select, textarea, [role='switch'], [role='radio']")) return null;
  return destino.closest(".tb-celda[data-bloque]")?.getAttribute("data-bloque") ?? null;
}

export function useClicDelLector(contenedor: RefObject<HTMLElement | null>, puntero: Resaltado, alClic: ClicEnCategoria | null): void {
  const actual = useRef({ puntero, alClic });
  actual.current = { puntero, alClic };
  // El contenedor puede montarse después (la página del lector aparece al entrar en la Vista previa):
  // el escucha se vuelve a enganchar cuando el clic se activa.
  const activo = alClic !== null;
  useEffect(() => {
    const el = contenedor.current;
    if (!el) return;
    const clic = (e: MouseEvent) => {
      const { puntero: r, alClic: fn } = actual.current;
      if (!fn || !r) return;
      const origen = origenDelClic(e.target);
      if (origen) fn(origen, r, e.metaKey || e.ctrlKey);
    };
    el.addEventListener("click", clic);
    return () => el.removeEventListener("click", clic);
  }, [contenedor, activo]);
}
