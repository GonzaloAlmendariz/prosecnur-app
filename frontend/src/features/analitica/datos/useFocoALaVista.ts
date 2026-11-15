// La variable de `?foco=` a la vista en "Variables de la base" (X10), con la
// regla de la lista de Frecuencias (tablas/llevarALaVista.ts): al llegar la
// lista salta sin animación; al elegir otra, se desplaza solo si no se ve.
//
// A diferencia de Frecuencias, aquí la lista se rehace justo después de
// llegar: alrededor de un segundo más tarde las secciones se reordenan y las
// filas pueden cambiar de alto. Medido sobre un estudio de 319 variables, la
// fila elegida quedaba 1,386 px por debajo de la vista con el mismo
// desplazamiento. Por eso, en la llegada y mientras la persona no toque la
// lista, cada cambio de alto o de orden vuelve a dejarla a la vista; deja de
// hacerlo al primer gesto o a los pocos segundos.

import { useEffect, useRef, type RefObject } from "react";

import { llevarLaElegidaALaVista } from "../tablas/llevarALaVista";

const VENTANA_DE_LLEGADA_MS = 4000;
const GESTOS = ["wheel", "touchstart", "keydown", "pointerdown"] as const;

export function useFocoALaVista(lista: RefObject<HTMLElement | null>, elegida: string | null, hayLista: boolean): void {
  // La llegada se mide en tiempo y no con una marca de "ya llevada": en
  // desarrollo React monta, desmonta y vuelve a montar cada efecto, y con la
  // marca la segunda vuelta ya no contaba como llegada y soltaba los observadores.
  const llegadaHasta = useRef<number | null>(null);
  const tocada = useRef(false);
  useEffect(() => {
    if (!hayLista || !elegida) return;
    const nodo = lista.current;
    const ahora = Date.now();
    const alLlegar = !tocada.current && (llegadaHasta.current === null || ahora < llegadaHasta.current);
    if (!llevarLaElegidaALaVista(nodo, alLlegar) || !alLlegar || !nodo) return;
    llegadaHasta.current ??= ahora + VENTANA_DE_LLEGADA_MS;

    const alTocar = () => { tocada.current = true; };
    const reajustar = () => {
      if (!tocada.current) llevarLaElegidaALaVista(nodo, true);
    };
    const porTamano = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(reajustar);
    const porOrden = typeof MutationObserver === "undefined" ? null : new MutationObserver(reajustar);
    porTamano?.observe(nodo);
    porOrden?.observe(nodo, { childList: true, subtree: true });
    const soltar = () => { porTamano?.disconnect(); porOrden?.disconnect(); };
    for (const gesto of GESTOS) window.addEventListener(gesto, alTocar, { capture: true, passive: true });
    const fin = window.setTimeout(soltar, Math.max(0, llegadaHasta.current - ahora));
    return () => {
      window.clearTimeout(fin);
      soltar();
      for (const gesto of GESTOS) window.removeEventListener(gesto, alTocar, { capture: true });
    };
    // Solo la elegida y la llegada de la lista: filtrar o buscar no mueve la lista.
  }, [elegida, hayLista, lista]);
}
