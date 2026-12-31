/**
 * "Ajustar alto" de un bloque que no muestra todas sus opciones (falla 09-F8). La nota "y 2 más" (`BarrasEnLaCelda.ts`)
 * dice qué falta; aquí se mide cuántas filas de la rejilla pide el bloque para mostrarlo todo.
 *
 * Se mide el dibujo real: sin las marcas de recorte y con el marco a su alto natural, en la misma tarea y sin que se
 * llegue a pintar. `offsetHeight` no depende de la escala del lienzo.
 */

import { useEffect, useState, type RefObject } from "react";

import { filasDeLaRejilla } from "../../modelo/capacidadDeTipos";

const RECORTADO = ".tb-bloque-cuerpo[data-quedan]";

/** Los bloques del lienzo con opciones fuera, en el orden de la página. */
export function bloquesRecortados(lienzo: ParentNode): string[] {
  return [...lienzo.querySelectorAll<HTMLElement>(`.tablero-celda[data-bloque]`)]
    .filter((c) => c.querySelector(RECORTADO) !== null)
    .map((c) => c.dataset.bloque ?? "")
    .filter(Boolean);
}

/** Filas de la rejilla que pide el bloque para mostrar todas sus opciones; `null` si no se puede medir. */
export function altoQueMuestraTodo(celda: HTMLElement): number | null {
  const marco = celda.querySelector<HTMLElement>(".tb-bloque");
  const cuerpo = celda.querySelector<HTMLElement>(RECORTADO);
  if (!marco || !cuerpo) return null;
  const quedan = cuerpo.dataset.quedan ?? "";
  const fuera = [...marco.querySelectorAll<HTMLElement>("[data-fuera]")];
  const { height, alignSelf } = marco.style;
  for (const f of fuera) f.removeAttribute("data-fuera");
  cuerpo.removeAttribute("data-quedan");
  marco.style.height = "auto";
  marco.style.alignSelf = "start";
  const natural = marco.offsetHeight;
  marco.style.height = height;
  marco.style.alignSelf = alignSelf;
  cuerpo.dataset.quedan = quedan;
  for (const f of fuera) f.dataset.fuera = "si";
  return natural > 0 ? filasDeLaRejilla(natural) : null;
}

/** Vigila qué bloques tienen opciones fuera. La marca la escribe el dibujo de cada bloque después de medirse. */
export function useBloquesRecortados(dentro: RefObject<HTMLElement | null>): readonly string[] {
  const [ids, setIds] = useState<readonly string[]>([]);
  useEffect(() => {
    let lienzo = dentro.current?.parentElement ?? null;
    while (lienzo && !lienzo.querySelector(".tablero-celda")) lienzo = lienzo.parentElement;
    if (!lienzo || typeof MutationObserver === "undefined") return undefined;
    const raiz = lienzo;
    let cuadro = 0;
    const leer = () => {
      cuadro = 0;
      const ahora = bloquesRecortados(raiz);
      setIds((antes) => (antes.join("|") === ahora.join("|") ? antes : ahora));
    };
    const pedir = () => { if (!cuadro) cuadro = requestAnimationFrame(leer); };
    const observador = new MutationObserver(pedir);
    observador.observe(raiz, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-quedan"] });
    leer();
    return () => {
      observador.disconnect();
      if (cuadro) cancelAnimationFrame(cuadro);
    };
  }, [dentro]);
  return ids;
}
