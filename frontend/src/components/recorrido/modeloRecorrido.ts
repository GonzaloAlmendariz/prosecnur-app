// El recorrido guiado de una pantalla, sin interfaz: sus pasos y dónde cabe el globo. Un paso señala un elemento real por
// `data-ayuda` o por un atributo estable del kit; el que no está a la vista se omite.

export type PasoDeRecorrido = {
  /** Selector de lo que señala. */
  en: string;
  titulo: string;
  /** Una o dos oraciones: para qué sirve y qué consecuencia no se ve. */
  texto: string;
};

export type Caja = { left: number; top: number; width: number; height: number };

const AIRE = 6;
const MARGEN = 12;

/** El elemento a la vista de un paso, o `null`. */
export function elementoDelPaso(paso: PasoDeRecorrido, raiz: ParentNode = document): HTMLElement | null {
  return [...raiz.querySelectorAll<HTMLElement>(paso.en)].find((e) => e.getClientRects().length > 0) ?? null;
}

export function pasosALaVista(pasos: readonly PasoDeRecorrido[], raiz: ParentNode = document): PasoDeRecorrido[] {
  return pasos.filter((p) => elementoDelPaso(p, raiz));
}

/** El resalte: la caja del elemento con aire, recortada a la ventana. */
export function resalteDe(r: Caja, ventana: { width: number; height: number }): Caja {
  const left = Math.max(4, r.left - AIRE);
  const top = Math.max(4, r.top - AIRE);
  return {
    left,
    top,
    width: Math.min(ventana.width - 4, r.left + r.width + AIRE) - left,
    height: Math.min(ventana.height - 4, r.top + r.height + AIRE) - top,
  };
}

/** Dónde va el globo: debajo, encima, a la derecha o a la izquierda del resalte, lo primero que quepa sin taparlo. */
export function lugarDelGlobo(f: Caja, globo: { width: number; height: number }, ventana: { width: number; height: number }): { left: number; top: number } {
  const x = Math.max(MARGEN, Math.min(f.left, ventana.width - globo.width - MARGEN));
  const y = Math.max(MARGEN, Math.min(f.top, ventana.height - globo.height - MARGEN));
  const lugares = [
    { left: x, top: f.top + f.height + MARGEN },
    { left: x, top: f.top - MARGEN - globo.height },
    { left: f.left + f.width + MARGEN, top: y },
    { left: f.left - MARGEN - globo.width, top: y },
  ];
  const cabe = (l: { left: number; top: number }) => l.left >= MARGEN && l.top >= MARGEN
    && l.left + globo.width <= ventana.width - MARGEN && l.top + globo.height <= ventana.height - MARGEN;
  return lugares.find(cabe) ?? { left: x, top: Math.max(MARGEN, ventana.height - globo.height - MARGEN) };
}
