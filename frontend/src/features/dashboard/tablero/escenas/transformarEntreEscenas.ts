/**
 * La transformación entre tipos de gráfico al pasar de escena, en pantalla (`transformacion.ts`): el lugar que sale está
 * en la capa de salida y el que llega en la escena nueva, en capas distintas. Se leen las marcas de los dos en el marco del
 * que llega, se pinta la transformación encima y, para ese par, se apagan la salida y la entrada de siempre.
 *
 * - Antes de pintar: el lugar nuevo deja su entrada (llega ya en su sitio), su dibujo se oculta y su movimiento propio se
 *   apaga mientras dura (`data-movimiento="reducido"`: una cifra que llega no cuenta desde cero). Del lugar que sale queda
 *   una copia de su dibujo junto al nuevo (`copiaDeLaPartida.ts`), así no depende de cuánto dura la capa de salida.
 * - En el cuadro siguiente, con el dibujo nuevo ajustado a su caja, se leen sus marcas. Si alguna no dice el código de su
 *   respuesta o las respuestas no son las mismas, no hay transformación: la copia se apaga y el gráfico nuevo entra con el
 *   fundido corto. Si el dibujo nuevo todavía espera sus cifras, se espera hasta `ESPERA_DE_LAS_CIFRAS_MS`.
 * - Los textos que siguen (el rótulo "Propia" de la barra pasa a la leyenda de la dona) viajan a su sitio; las cifras
 *   entran ya finales al terminar; lo demás de la copia se apaga en 120 ms.
 *
 * Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import { copiaDelLugar, ponerJuntoAlLugar } from "./copiaDeLaPartida";
import { lectorDe, marcasDe, ocultoPorSuHoja, textosDe } from "./lecturaDelDibujo";
import { CURVA_DEL_RECORRIDO } from "./movimientoDelRecorrido";
import { entradaDelTexto, estadoEn, textosQueSiguen, type Marca } from "./partir";
import { desplazada, emparejadasPorCodigo, transformacionEntreTipos } from "./transformacion";
import { pintar } from "./usePartida";

/** Lo más que se espera a que el gráfico nuevo tenga sus cifras para transformarse; después entra con el fundido. */
export const ESPERA_DE_LAS_CIFRAS_MS = 360;
/** El fundido corto con que entra el gráfico nuevo si no hay transformación. */
const FUNDIDO_MS = 240;

const SVG = "http://www.w3.org/2000/svg";
const lamDe = (slot: HTMLElement): HTMLElement | null => slot.querySelector<HTMLElement>(":scope > .tb-lam-bloque");
const ahora = (): number => (typeof performance !== "undefined" ? performance.now() : Date.now());

/** Las marcas de un dibujo; los tramos de una apilada toman el código de su capa si lo dice (`data-opcion`). */
function marcasConCodigo(slot: HTMLElement, lam: HTMLElement): { m: Marca; el: Element | null }[] {
  return marcasDe(slot, lam).map((x) => {
    const op = x.el?.parentElement?.classList.contains("tb-tramo-capa") ? x.el.parentElement.dataset.opcion : undefined;
    return op !== undefined && /^o:#\d+\|t$/.test(x.m.k) ? { m: { ...x.m, k: `o:${op}|t`, oc: op }, el: x.el } : x;
  });
}

const anima = (el: Element, kf: Keyframe[], o: KeyframeAnimationOptions, limpiezas: (() => void)[]): void => {
  if (typeof (el as HTMLElement).animate !== "function") return;
  const a = (el as HTMLElement).animate(kf, { fill: "backwards", ...o });
  Promise.resolve(a.finished).catch(() => undefined);
  limpiezas.push(() => a.cancel());
};

/**
 * Transforma el lugar `viejo` (en la capa de salida) en el lugar `nuevo` (en la escena que llega). Devuelve cómo terminar
 * antes de tiempo. Lo llama el escenario antes de pintar, con la capa de salida ya dibujada.
 */
export function transformarEntreEscenas(viejo: HTMLElement, nuevo: HTMLElement): () => void {
  const limpiezas: (() => void)[] = [];
  let listo = false;
  let cuadro = 0;
  const fin = () => {
    if (listo) return;
    listo = true;
    cancelAnimationFrame(cuadro);
    for (const l of limpiezas.splice(0)) l();
  };
  const lamViejo = lamDe(viejo);
  const lamNuevo = lamDe(nuevo);
  if (!lamViejo || !lamNuevo || typeof requestAnimationFrame === "undefined") return fin;

  // El lugar nuevo llega ya en su sitio: sin la entrada de siempre (desde su lado, con fundido).
  if (typeof nuevo.getAnimations === "function") for (const a of nuevo.getAnimations()) a.cancel();
  // Las marcas del que sale, en el marco del que llega (están en capas distintas, en el mismo marco escalado).
  const rv = viejo.getBoundingClientRect();
  const rn = nuevo.getBoundingClientRect();
  const k = nuevo.offsetWidth > 0 ? rn.width / nuevo.offsetWidth || 1 : 1;
  const dx = (rv.left - rn.left) / k;
  const dy = (rv.top - rn.top) / k;
  const A = marcasConCodigo(viejo, lamViejo).map((x) => desplazada(x.m, dx, dy));
  const textosA = textosDe(viejo, lamViejo).map((x) => ({ ...x.t, x: x.t.x + dx, y: x.t.y + dy }));
  const cajaA = lectorDe(viejo).caja(lamViejo);
  const copia = ponerJuntoAlLugar(nuevo, copiaDelLugar(viejo, lamViejo), { ...cajaA, x: cajaA.x + dx, y: cajaA.y + dy });
  limpiezas.push(() => copia.remove());
  viejo.style.visibility = "hidden";
  // Mientras dura, el gráfico nuevo no anima por su cuenta (una cifra que llega no cuenta desde cero).
  const quieto = nuevo.closest('[data-movimiento="reducido"]') === null;
  if (quieto) {
    nuevo.setAttribute("data-movimiento", "reducido");
    limpiezas.push(() => nuevo.removeAttribute("data-movimiento"));
  }
  lamNuevo.style.visibility = "hidden";
  limpiezas.push(() => (lamNuevo.style.visibility = ""));
  // Lo demás del lugar nuevo (su rótulo) entra mientras la copia se apaga.
  for (const h of nuevo.children) if (h !== lamNuevo) anima(h, [{ opacity: 0 }, { opacity: 1 }], { delay: 80, duration: 240, easing: "linear" }, limpiezas);

  const desde = ahora();
  /** Sin transformación: la copia se apaga y el gráfico nuevo entra con el fundido corto. */
  const fundir = () => {
    lamNuevo.style.visibility = "";
    anima(copia, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "linear", fill: "forwards" }, limpiezas);
    anima(lamNuevo, [{ opacity: 0 }, { opacity: 1 }], { duration: FUNDIDO_MS, easing: "linear" }, limpiezas);
    const t = window.setTimeout(fin, FUNDIDO_MS + 20);
    limpiezas.push(() => window.clearTimeout(t));
  };

  const empezar = () => {
    if (listo) return;
    // El dibujo nuevo ya está ajustado: sus primeras pinturas (barras que crecen desde el eje) terminan antes de leerlo.
    if (typeof lamNuevo.getAnimations === "function") for (const a of lamNuevo.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
    const nuevas = marcasConCodigo(nuevo, lamNuevo);
    const B = nuevas.map((x) => x.m);
    if (!B.length && ahora() - desde < ESPERA_DE_LAS_CIFRAS_MS) {
      cuadro = requestAnimationFrame(empezar);
      return;
    }
    if (!emparejadasPorCodigo(A, B)) return fundir();
    lamNuevo.style.visibility = "";
    const T = transformacionEntreTipos(A, B);
    const dur = T.dur;
    const capa = document.createElementNS(SVG, "svg");
    capa.setAttribute("class", "tb-partida-capa");
    capa.setAttribute("aria-hidden", "true");
    capa.setAttribute("width", String(nuevo.offsetWidth));
    capa.setAttribute("height", String(nuevo.offsetHeight));
    capa.setAttribute("viewBox", `0 0 ${nuevo.offsetWidth} ${nuevo.offsetHeight}`);
    Object.assign(capa.style, { position: "absolute", left: `${nuevo.offsetLeft}px`, top: `${nuevo.offsetTop}px`, overflow: "visible", pointerEvents: "none", zIndex: "5" });
    const nodos = T.pistas.map(() => capa.appendChild(document.createElementNS(SVG, "path")));
    (nuevo.parentElement ?? nuevo).appendChild(capa);
    limpiezas.push(() => capa.remove());
    for (const x of nuevas) if (x.el) (x.el as HTMLElement).style.visibility = "hidden";
    limpiezas.push(() => nuevas.forEach((x) => x.el && ((x.el as HTMLElement).style.visibility = "")));
    copia.querySelectorAll<HTMLElement>('.tb-barra-relleno, .tb-tramo-relleno, .tb-dona-arco').forEach((el) => (el.style.visibility = "hidden"));

    // Los textos que siguen viajan desde su sitio en el dibujo anterior; los demás de la copia se apagan.
    const zoom = parseFloat(getComputedStyle(lamNuevo).zoom) || 1;
    const textos = textosDe(nuevo, lamNuevo);
    const siguen = textosQueSiguen(textosA, textos.map((x) => x.t));
    const conTexto = new Set<Element>();
    const deLaCopia = [...copia.querySelectorAll<HTMLElement>("*")].filter((el) => !(el instanceof SVGElement) && [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && (n.textContent ?? "").trim()));
    textos.forEach((x, j) => {
      const i = siguen.get(j);
      if (i === undefined) return;
      const de = textosA[i];
      deLaCopia.find((el) => (el.textContent?.trim() ?? "") === de.texto)?.style.setProperty("visibility", "hidden");
      anima(x.el, [{ transform: `translate(${(de.x - x.t.x) / zoom}px, ${(de.y - x.t.y) / zoom}px)` }, { transform: "translate(0px, 0px)" }], { duration: dur, easing: CURVA_DEL_RECORRIDO, composite: "add" }, limpiezas);
      for (let e: Element | null = x.el; e && e !== lamNuevo; e = e.parentElement) conTexto.add(e);
    });
    anima(copia, [{ opacity: 1 }, { opacity: 0 }], { duration: 120, easing: "linear", fill: "forwards" }, limpiezas);
    // Lo nuevo que no viaja entra al final; las cifras ya finales, sin contar.
    const conArcos = A.some((m) => m.f === "arc") || B.some((m) => m.f === "arc");
    const entrar = (el: Element) => {
      if (conTexto.has(el)) {
        for (const h of el.children) entrar(h);
        return;
      }
      // Lo que la hoja oculta sigue oculto: animar su opacidad lo mostraría a media escena (D10).
      if (ocultoPorSuHoja(el)) return;
      const texto = el.textContent?.trim() ?? "";
      const e = entradaDelTexto(texto, dur, conArcos);
      anima(el, [{ opacity: 0 }, { opacity: 1 }], { delay: e.desde, duration: e.hasta - e.desde, easing: "linear" }, limpiezas);
    };
    for (const h of lamNuevo.children) entrar(h);
    const inicio = ahora();
    const paso = () => {
      if (listo) return;
      const t = ahora() - inicio;
      if (t >= dur) return fin();
      T.pistas.forEach((p, i) => {
        const m = estadoEn(p, t);
        const n = nodos[i];
        if (!m || m.op <= 0.004) n.setAttribute("display", "none");
        else {
          n.removeAttribute("display");
          pintar(n, m);
        }
      });
      cuadro = requestAnimationFrame(paso);
    };
    paso();
  };
  // En el cuadro siguiente el dibujo nuevo ya está ajustado a su caja.
  cuadro = requestAnimationFrame(empezar);
  return fin;
}
