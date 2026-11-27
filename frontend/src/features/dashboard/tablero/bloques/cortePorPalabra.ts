/**
 * Corte por palabra de los rótulos que no caben en sus líneas.
 *
 * La hoja limita cada rótulo a una, dos o tres líneas y, sola, corta donde se acaba la caja: a media palabra
 * ("durant…"). Aquí se mide cada rótulo recortado y se deja en su lugar el mayor número de palabras enteras que cabe,
 * con los puntos suspensivos al final. El texto entero sigue en `title` (lo pone cada bloque) y, para los lectores de
 * pantalla, en las tablas equivalentes.
 *
 * Además marca las leyendas de nombres largos (`data-larga`), que la hoja pasa a lista vertical bajo el gráfico.
 *
 * Trabaja sobre el nodo de texto que React ya puso (cambia su valor, no el nodo): si React escribe otro texto, se
 * vuelve a medir desde ese. Mide por layout; en el DOM de pruebas no hay geometría y nada cambia.
 */

import { repartirLeyendas } from "./leyendaPareja";
import { useLayoutEffect, type RefObject } from "react";
import { recortesDistintos } from "./recorteDistintivo";

/** Rótulos que la hoja limita a un número de líneas. */
export const ROTULOS_CON_LIMITE =
  ".tb-bloque-titulo, .tb-barra-rot, .tb-escala-rot, .tb-cruce-nombre, .tb-agrupada-rot, .tb-calor-rot, .tb-calor-col, .tb-dona-ley-rot, .tb-radar-valores > li > span, .tb-tabla-rot, .tb-escala-ley > li, .tb-lineas-x > span, .tb-mapa-numeros > li > span:first-of-type, .tb-cifra-rot, .tb-dispersion-eje-x, .tb-dispersion-eje-y, .tb-tabla-cmp-rot, .tb-tabla-cmp-nombre, .tb-filacmp-rot, .tb-filacmp-nombre, .tb-bat-rot";

/** Rótulos de fila que se leen juntos: si dos coinciden tras el recorte, se vuelven a recortar por el medio. */
export const ROTULOS_DE_FILA =
  ".tb-dona-ley-rot, .tb-calor-rot, .tb-tabla-rot, .tb-escala-rot, .tb-agrupada-rot, .tb-barra-rot, .tb-radar-valores > li > span, .tb-tabla-cmp-rot, .tb-filacmp-rot, .tb-bat-rot";

/** Una entrada de leyenda con más caracteres que estos no cabe junto a otras en una línea. */
export const LARGO_DE_LEYENDA_EN_LINEA = 26;

const PUNTOS = "…";
/** Menos caracteres que estos no nombran nada: ahí se prefiere el corte de la hoja. */
const MINIMO_LEGIBLE = 4;

/** Las primeras `k` palabras con los puntos al final, sin dejar un signo suelto antes de ellos. */
export function primerasPalabras(palabras: readonly string[], k: number): string {
  return `${palabras.slice(0, k).join(" ").replace(/[\s,;:.(¿¡-]+$/, "")}${PUNTOS}`;
}

/** El mayor `k` (de 1 a `total - 1`) para el que `cabe(k)`; 1 si ninguno cabe. `cabe` es monótona. */
export function mayorQueCabe(total: number, cabe: (k: number) => boolean): number {
  let lo = 1;
  let hi = Math.max(1, total - 1);
  while (lo < hi) {
    const medio = Math.ceil((lo + hi) / 2);
    if (cabe(medio)) lo = medio;
    else hi = medio - 1;
  }
  return lo;
}

type Estado = { entero: string; puesto: string };
/** El texto entero de cada rótulo recortado, por su nodo. */
const estados = new WeakMap<Text, Estado>();

const recortado = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;

/** El nodo de texto del rótulo: el único con contenido entre sus hijos directos. */
function nodoDeTexto(el: HTMLElement): Text | null {
  let nodo: Text | null = null;
  for (const n of el.childNodes) {
    if (n.nodeType !== Node.TEXT_NODE || !(n.nodeValue ?? "").trim()) continue;
    if (nodo) return null;
    nodo = n as Text;
  }
  return nodo;
}

function ajustar(el: HTMLElement): void {
  const nodo = nodoDeTexto(el);
  if (!nodo) return;
  const valor = nodo.nodeValue ?? "";
  let estado = estados.get(nodo);
  // React escribió otro texto (o es la primera vez): ese es el entero.
  if (!estado || valor !== estado.puesto) estado = { entero: valor, puesto: valor };
  if (nodo.nodeValue !== estado.entero) nodo.nodeValue = estado.entero;
  let puesto = estado.entero;
  if (recortado(el)) {
    const palabras = estado.entero.trim().split(/\s+/);
    if (palabras.length > 1) {
      const k = mayorQueCabe(palabras.length, (n) => {
        nodo.nodeValue = primerasPalabras(palabras, n);
        return !recortado(el);
      });
      puesto = primerasPalabras(palabras, k);
      // Si lo que cabe entero no llega a decir nada ("1…" de "1. Considera que…"), se deja el texto completo y la hoja
      // lo corta donde termina la caja: se lee más con media palabra que con un número suelto.
      if (puesto.length - PUNTOS.length < MINIMO_LEGIBLE) puesto = estado.entero;
      nodo.nodeValue = puesto;
    }
  }
  estados.set(nodo, { entero: estado.entero, puesto });
}

/**
 * Las filas de un bloque cuyo recorte coincide con el de otra de enunciado distinto se recortan por el medio, para que
 * se distingan. Las demás quedan como las dejó `ajustar`.
 */
function distinguirFilas(raiz: HTMLElement): void {
  const filas = [...raiz.querySelectorAll<HTMLElement>(ROTULOS_DE_FILA)].flatMap((el) => {
    const nodo = nodoDeTexto(el);
    const estado = nodo ? estados.get(nodo) : undefined;
    return nodo && estado ? [{ el, nodo, estado }] : [];
  });
  if (filas.length < 2) return;
  const nuevos = recortesDistintos(
    filas.map((f) => f.estado.entero),
    filas.map((f) => f.estado.puesto),
    (i, texto) => {
      filas[i].nodo.nodeValue = texto;
      return !recortado(filas[i].el);
    },
  );
  filas.forEach((f, i) => {
    f.nodo.nodeValue = nuevos[i];
    estados.set(f.nodo, { entero: f.estado.entero, puesto: nuevos[i] });
  });
}

/** Marca las leyendas con algún nombre largo: la hoja las pasa a lista vertical. */
function marcarLeyendas(raiz: HTMLElement): void {
  raiz.querySelectorAll<HTMLElement>(".tb-escala-ley").forEach((ley) => {
    const larga = [...ley.children].some((li) => {
      const nodo = li instanceof HTMLElement ? nodoDeTexto(li) : null;
      const texto = nodo ? (estados.get(nodo)?.entero ?? nodo.nodeValue ?? "") : (li.textContent ?? "");
      return texto.trim().length > LARGO_DE_LEYENDA_EN_LINEA;
    });
    if (larga) ley.dataset.larga = "si";
    else delete ley.dataset.larga;
  });
}

/** Devuelve su texto entero a los rótulos recortados, para medir con él (el gráfico en foco no los limita en líneas). */
export function rotulosEnteros(raiz: HTMLElement): void {
  raiz.querySelectorAll<HTMLElement>(ROTULOS_CON_LIMITE).forEach((el) => {
    const nodo = nodoDeTexto(el);
    const estado = nodo ? estados.get(nodo) : undefined;
    if (!nodo || !estado || nodo.nodeValue !== estado.puesto || estado.puesto === estado.entero) return;
    nodo.nodeValue = estado.entero;
    estados.set(nodo, { entero: estado.entero, puesto: estado.entero });
  });
}

/** Cuida los rótulos de un bloque: al montar, cuando cambia su contenido y cuando cambia su tamaño. */
export function useCortePorPalabra(bloque: RefObject<HTMLElement | null>): void {
  useLayoutEffect(() => {
    const raiz = bloque.current;
    if (!raiz || typeof ResizeObserver === "undefined") return undefined;
    let cuadro = 0;
    let propio = false;
    const pasar = () => {
      propio = true;
      marcarLeyendas(raiz);
      repartirLeyendas(raiz);
      raiz.querySelectorAll<HTMLElement>(ROTULOS_CON_LIMITE).forEach((el) => ajustar(el));
      distinguirFilas(raiz);
      // Los cambios de esta pasada llegan al observador como microtarea: se descartan ahí.
      queueMicrotask(() => {
        mo?.takeRecords();
        propio = false;
      });
    };
    const pedir = () => {
      if (propio) return;
      cancelAnimationFrame(cuadro);
      cuadro = requestAnimationFrame(pasar);
    };
    const ro = new ResizeObserver(pedir);
    ro.observe(raiz);
    const mo = typeof MutationObserver === "undefined" ? null : new MutationObserver(pedir);
    mo?.observe(raiz, { childList: true, subtree: true, characterData: true });
    pasar();
    return () => {
      cancelAnimationFrame(cuadro);
      ro.disconnect();
      mo?.disconnect();
    };
  }, [bloque]);
}
