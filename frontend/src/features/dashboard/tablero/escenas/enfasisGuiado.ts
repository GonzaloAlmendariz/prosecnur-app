/**
 * La opción resaltada de una escena (la de la que habla el titular) y el énfasis guiado al llegar (plan del 2026-11-25,
 * propuesta 2): la resaltada queda a tono pleno y las demás bajan primero un escalón mientras la escena vuela y, al
 * terminar el vuelo, al tono atenuado de siempre (`laminas.css`, `data-lam-enf`). La mirada cae donde cae el argumento
 * sin que nada parpadee: solo se guía una opción que pasa de verse plena a verse atenuada; la que ya estaba atenuada no
 * se mueve, y sin opción resaltada no pasa nada.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { CURVA_DEL_RECORRIDO, DURACION_DEL_RECORRIDO_MS } from "./movimientoDelRecorrido";

/** El escalón intermedio, durante el vuelo. */
export const ESCALON_DEL_ENFASIS = 0.55;
/** Del escalón al tono atenuado, después del vuelo. */
export const ASIENTO_DEL_ENFASIS_MS = 300;

/** ¿Una opción se ve atenuada? Solo si su gráfico lleva énfasis y ella no es la resaltada. */
export const atenuada = (conEnfasis: boolean, resaltada: boolean): boolean => conEnfasis && !resaltada;

/** ¿Se guía esta opción? Pasa de verse plena a verse atenuada y la escena se mueve. */
export const seGuia = (antes: boolean, despues: boolean, conMovimiento: boolean): boolean => conMovimiento && !antes && despues;

/** Los cuadros del énfasis guiado, de la opacidad plena al atenuado `final`. */
export function cuadrosDelEnfasis(final: number): { cuadros: Keyframe[]; duracion: number } {
  const duracion = DURACION_DEL_RECORRIDO_MS + ASIENTO_DEL_ENFASIS_MS;
  const escalon = Math.max(final, ESCALON_DEL_ENFASIS);
  return {
    duracion,
    cuadros: [
      { opacity: 1, easing: CURVA_DEL_RECORRIDO },
      { opacity: escalon, offset: DURACION_DEL_RECORRIDO_MS / duracion, easing: CURVA_DEL_RECORRIDO },
      { opacity: final },
    ],
  };
}

/**
 * Marca la opción resaltada en todos los bloques que tengan ese código (las demás se atenúan por CSS) y, si `guiar`, anima
 * el énfasis guiado de las que pasan a atenuarse. Devuelve las animaciones creadas.
 */
export function marcarResaltada(raiz: HTMLElement, codigo: string | null, guiar: boolean): Animation[] {
  const guiadas: HTMLElement[] = [];
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque").forEach((slot) => {
    const tenia = slot.hasAttribute("data-con-enfasis");
    if (codigo) slot.setAttribute("data-con-enfasis", "");
    else slot.removeAttribute("data-con-enfasis");
    slot.querySelectorAll<HTMLElement>("[data-ancla]").forEach((el) => {
      const antes = atenuada(tenia, el.hasAttribute("data-lam-enf"));
      const esLa = codigo !== null && el.dataset.ancla === codigo;
      if (esLa) el.setAttribute("data-lam-enf", "");
      else el.removeAttribute("data-lam-enf");
      if (seGuia(antes, atenuada(codigo !== null, esLa), guiar) && !slot.hasAttribute("data-tenue")) guiadas.push(el);
    });
  });
  const out: Animation[] = [];
  for (const el of guiadas) {
    if (typeof el.animate !== "function") continue;
    // La transición de la hoja (que la lectura del estilo pone en marcha) se retira para que no tape el guiado, y el tono
    // final lo dice la hoja.
    void getComputedStyle(el).opacity;
    for (const a of el.getAnimations()) if (typeof CSSTransition !== "undefined" && a instanceof CSSTransition && a.transitionProperty === "opacity") a.cancel();
    const final = Number.parseFloat(getComputedStyle(el).opacity);
    if (!Number.isFinite(final) || final >= 1) continue;
    const { cuadros, duracion } = cuadrosDelEnfasis(final);
    out.push(el.animate(cuadros, { duration: duracion }));
  }
  return out;
}
