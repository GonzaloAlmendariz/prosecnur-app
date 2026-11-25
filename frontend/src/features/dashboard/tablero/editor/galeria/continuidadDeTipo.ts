/**
 * Cambio de tipo con continuidad (auditoría del editor, propuesta P5; prototipo aprobado, `galeria.js`, `morfar`): al
 * elegir otro tipo para el mismo bloque, cada marca del dibujo viaja a su sitio en el dibujo nuevo (la barra de una
 * respuesta se curva hasta ser su arco de la dona). Es el mismo gesto que ya hacen las escenas al comparar, con las
 * mismas piezas: se leen las marcas con `escenas/lecturaDelDibujo`, se emparejan por el código de su respuesta y se
 * transforman con `escenas/transformacion` en el tiempo del recorrido.
 *
 * - Si los dos dibujos no tienen las mismas respuestas, cada una con su código (una cifra, una tabla, un mapa), no
 *   hay transformación: el dibujo nuevo entra con un fundido corto.
 * - Con movimiento reducido no se mueve nada: el bloque cambia y ya.
 * - El cambio del documento es uno solo y ocurre al empezar; la transformación solo se dibuja encima. Si algo falta
 *   (el bloque no está en el lienzo, el dibujo nuevo tarda), el bloque queda como lo dejó el cambio.
 *
 * `escenas/transformarEntreEscenas.ts` no se usa tal cual: pide los dos dibujos a la vez, cada uno en su lugar de
 * una escena (`.tb-lam-bloque`), y en el lienzo el bloque es un solo nodo que React vuelve a pintar.
 */

import { marcasDe } from "../../escenas/lecturaDelDibujo";
import { DURACION_DEL_RECORRIDO_MS } from "../../escenas/movimientoDelRecorrido";
import { estadoEn, type Marca } from "../../escenas/partir";
import { desplazada, emparejadasPorCodigo, transformacionEntreTipos } from "../../escenas/transformacion";
import { pintar } from "../../escenas/usePartida";

/** Lo más que se espera al dibujo nuevo antes de dejarlo entrar con el fundido. */
export const ESPERA_DEL_DIBUJO_MS = 360;
/** El fundido corto con que entra un dibujo que no se puede transformar. */
export const FUNDIDO_MS = 240;

const SVG = "http://www.w3.org/2000/svg";

const celdaDe = (bloqueId: string): HTMLElement | null =>
  typeof document === "undefined" ? null : document.querySelector<HTMLElement>(`.tablero-celda[data-bloque="${CSS.escape(bloqueId)}"]`);
const contenidoDe = (celda: HTMLElement): HTMLElement | null => celda.querySelector<HTMLElement>(":scope > .tablero-celda-contenido");
const tipoDibujado = (contenido: HTMLElement): string | null => contenido.querySelector<HTMLElement>(".tb-bloque")?.dataset.tipo ?? null;

/** ¿Se puede animar aquí? No con movimiento reducido ni donde no hay cuadros de animación. */
export function conMovimiento(): boolean {
  if (typeof window === "undefined" || typeof requestAnimationFrame === "undefined") return false;
  return !(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
}

function fundir(contenido: HTMLElement): void {
  if (typeof contenido.animate !== "function") return;
  contenido.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: FUNDIDO_MS, easing: "ease-out" });
}

/**
 * Aplica `cambiar` (el cambio de tipo del bloque en el documento) y dibuja la continuidad entre el dibujo que había
 * y el que queda. `cambiar` se llama siempre, una sola vez y de inmediato.
 */
export function cambiarConContinuidad(bloqueId: string, cambiar: () => void): void {
  const celda = conMovimiento() ? celdaDe(bloqueId) : null;
  const contenido = celda ? contenidoDe(celda) : null;
  if (!celda || !contenido) {
    cambiar();
    return;
  }
  const tipoAntes = tipoDibujado(contenido);
  const antes = celda.getBoundingClientRect();
  const A = marcasDe(celda, contenido).map((x) => x.m);
  cambiar();

  const desde = performance.now();
  const esperar = () => {
    const nueva = celdaDe(bloqueId);
    const dibujo = nueva ? contenidoDe(nueva) : null;
    if (!nueva || !dibujo) return;
    const paso = performance.now() - desde;
    // Hasta que React pinta el tipo nuevo, el dibujo sigue siendo el anterior.
    if (tipoDibujado(dibujo) === tipoAntes && paso < ESPERA_DEL_DIBUJO_MS) {
      requestAnimationFrame(esperar);
      return;
    }
    // Las primeras pinturas del dibujo nuevo (barras que crecen desde el eje) terminan antes de leerlo.
    if (typeof dibujo.getAnimations === "function") for (const a of dibujo.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
    const nuevas = marcasDe(nueva, dibujo);
    const B = nuevas.map((x) => x.m);
    if (!B.length && A.length && paso < ESPERA_DEL_DIBUJO_MS) {
      requestAnimationFrame(esperar);
      return;
    }
    if (!emparejadasPorCodigo(A, B)) {
      fundir(dibujo);
      return;
    }
    transformar(nueva, dibujo, antes, A, nuevas);
  };
  requestAnimationFrame(esperar);
}

function transformar(celda: HTMLElement, dibujo: HTMLElement, antes: DOMRect, A: readonly Marca[], nuevas: readonly { m: Marca; el: Element | null }[]): void {
  const ahora = celda.getBoundingClientRect();
  // Las marcas se leen en píxeles de la celda sin la escala del lienzo; la capa se dibuja en esas mismas unidades.
  const k = celda.offsetWidth > 0 ? ahora.width / celda.offsetWidth || 1 : 1;
  const dx = (antes.left - ahora.left) / k;
  const dy = (antes.top - ahora.top) / k;
  const T = transformacionEntreTipos(A.map((m) => desplazada(m, dx, dy)), nuevas.map((x) => x.m), DURACION_DEL_RECORRIDO_MS);

  const capa = document.createElementNS(SVG, "svg");
  capa.setAttribute("aria-hidden", "true");
  capa.setAttribute("width", String(celda.offsetWidth));
  capa.setAttribute("height", String(celda.offsetHeight));
  capa.setAttribute("viewBox", `0 0 ${celda.offsetWidth} ${celda.offsetHeight}`);
  capa.setAttribute("class", "tablero-gal-continuidad");
  Object.assign(capa.style, { position: "fixed", left: `${ahora.left}px`, top: `${ahora.top}px`, transform: k === 1 ? "" : `scale(${k})`, transformOrigin: "0 0", overflow: "visible", pointerEvents: "none", zIndex: "5" });
  const nodos = T.pistas.map(() => capa.appendChild(document.createElementNS(SVG, "path")));
  document.body.appendChild(capa);

  const ocultas = nuevas.map((x) => x.el).filter((el): el is HTMLElement | SVGElement => el instanceof HTMLElement || el instanceof SVGElement);
  for (const el of ocultas) el.style.visibility = "hidden";
  // Lo demás del dibujo nuevo (rótulos, cifras, leyenda) entra mientras las marcas viajan.
  const entrada = typeof dibujo.animate === "function" ? dibujo.animate([{ opacity: 0.2 }, { opacity: 1 }], { duration: Math.round(T.dur * 0.8), easing: "ease-out" }) : null;

  let cuadro = 0;
  const terminar = () => {
    cancelAnimationFrame(cuadro);
    capa.remove();
    for (const el of ocultas) el.style.visibility = "";
    window.removeEventListener("resize", terminar);
    document.removeEventListener("scroll", terminar, true);
  };
  // Si la página se mueve o cambia de tamaño a mitad del viaje, se corta: el dibujo nuevo ya está en su sitio.
  window.addEventListener("resize", terminar);
  document.addEventListener("scroll", terminar, true);
  void entrada?.finished.catch(() => undefined);

  const inicio = performance.now();
  const pintarCuadro = () => {
    const t = performance.now() - inicio;
    if (t >= T.dur || !celda.isConnected) return terminar();
    T.pistas.forEach((p, i) => {
      const m = estadoEn(p, t);
      const nodo = nodos[i];
      if (!m || m.op <= 0.004) nodo.setAttribute("display", "none");
      else {
        nodo.removeAttribute("display");
        pintar(nodo, m);
      }
    });
    cuadro = requestAnimationFrame(pintarCuadro);
  };
  pintarCuadro();
}
