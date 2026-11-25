/**
 * La página bajo la sala (`salaDesdeLaPagina.ts`): dónde está cada bloque en pantalla, cómo llevarlo a la vista y el hueco
 * del que está en la sala. Lo usan la Vista previa de la app y el tablero publicado con su propio contenedor de página.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { useCallback, useState, type RefObject } from "react";
import type { PaginaBajoLaSala, RectDePantalla } from "./salaDesdeLaPagina";

const escapar = (v: string) => v.replace(/["\\]/g, "\\$&");

/** El rótulo de una opción del dibujo: su letra es la que se lee del bloque en la página y en la escena. */
export const ROTULO_DE_OPCION = ".tb-barra-rot, .tb-escala-rot, .tb-agrupada-rot, .tb-cruce-nombre, .tb-dona-ley-rot, .tb-puntos-rot, .tb-lista-rot";

/**
 * El alto de la primera línea del texto de un elemento, en píxeles de pantalla: va en proporción a la letra tal como se
 * ve, con la escala de la sala y el `zoom` de un bloque de escena incluidos (lo que `getComputedStyle` no da).
 */
export function altoDeLaTinta(el: Element): number {
  if (typeof document === "undefined" || typeof document.createRange !== "function") return NaN;
  const r = document.createRange();
  r.selectNodeContents(el);
  const linea = typeof r.getClientRects === "function" ? [...r.getClientRects()].find((x) => x.height > 0) : undefined;
  return linea ? linea.height : NaN;
}

export function useSalaSobreLaPagina(contenedor: RefObject<HTMLElement | null>): {
  fuera: string | null;
  bajoLaSala: (desde: PaginaBajoLaSala["desde"]) => PaginaBajoLaSala;
} {
  const [fuera, setFuera] = useState<string | null>(null);
  const celda = useCallback((bloque: string) => contenedor.current?.querySelector<HTMLElement>(`.tb-celda[data-bloque="${escapar(bloque)}"]`) ?? null, [contenedor]);
  const bajoLaSala = useCallback(
    (desde: PaginaBajoLaSala["desde"]): PaginaBajoLaSala => ({
      desde,
      medir: (bloque) => {
        const c = celda(bloque);
        const r = c?.getBoundingClientRect();
        if (!c || !r || r.width <= 0 || r.height <= 0) return null;
        // La letra del cuerpo del bloque y el fondo de su tarjeta, como se ven en la página.
        const tarjeta = c.querySelector<HTMLElement>(".tb-bloque");
        const cuerpo = c.querySelector<HTMLElement>(ROTULO_DE_OPCION) ?? c.querySelector<HTMLElement>(".tb-bloque-cuerpo") ?? tarjeta;
        const letra = cuerpo ? altoDeLaTinta(cuerpo) : NaN;
        const fondo = tarjeta ? getComputedStyle(tarjeta).backgroundColor : "";
        return { left: r.left, top: r.top, width: r.width, height: r.height, ...(Number.isFinite(letra) ? { letra } : {}), ...(fondo ? { fondo } : {}) } satisfies RectDePantalla;
      },
      situar: (bloque) => {
        const c = celda(bloque);
        if (!c) return;
        const r = c.getBoundingClientRect();
        // A la vista y a media altura si no se veía (prototipo, `situar`).
        if (r.top < 60 || r.bottom > window.innerHeight - 10) c.scrollIntoView?.({ block: r.height < window.innerHeight - 80 ? "center" : "start" });
      },
      hueco: setFuera,
    }),
    [celda],
  );
  return { fuera, bajoLaSala };
}
