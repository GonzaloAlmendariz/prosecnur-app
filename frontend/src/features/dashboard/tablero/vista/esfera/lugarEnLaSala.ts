/**
 * Lo que la esfera necesita saber de la sala de Presentar para abrirse (prototipo aprobado, `acciones.js`, `cajaArea` y
 * `obstaculos`): dónde caben las herramientas, qué no conviene tapar (controles, textos y datos del gráfico) y dónde queda
 * lo que cambia al elegir una (para su viaje). Lee el DOM ya dibujado; no lo cambia.
 *
 * Es de la app (los nombres de clase de la sala): el visor tendrá el suyo.
 */

import type { Caja, Obstaculo, TipoDeObstaculo } from "./posicionDeLaEsfera";

type Rect = { left: number; top: number; right: number; bottom: number };

/** Lo que es un mando en la sala: el hilo, el título del foco, las fichas, la repisa, la tarjeta, el pie y la barra. */
export const CONTROLES_DE_LA_SALA = ".tb-esc-hilo, .tb-esc-foco-titulo, .tb-esc-cond, .tb-esc-bloque-fichas, .tb-esc-rep, .tb-tarj, .tb-esc-pie, .tb-esc-titular, .tb-pres-ctl";
/**
 * Dónde hay texto del gráfico: su cuerpo, su nombre y su base. Todo texto a la vista cuenta por su tinta (cada línea) y no
 * se tapa, como un mando: los rótulos de las filas, las cifras, las celdas y cabeceras de una tabla, los ejes y las
 * leyendas. El nombre de una herramienta es texto sin fondo: encima de otro texto no se lee ninguno de los dos, y un
 * círculo encima de un rótulo lo esconde (indicación del dueño del 2026-11-25, con la esfera sobre los rótulos de las filas).
 * El blanco entre textos y las marcas (barras, pistas, puntos, sectores) siguen libres para las herramientas.
 */
const CON_TEXTO = ".tb-esc-bloque, .tb-esc-rot, .tb-esc-base";
/** Lo que solo oye el lector de pantalla o está plegado: no ocupa lugar en pantalla. */
const SIN_LUGAR = ".tb-solo-lector, [hidden]";
const MARCA = '[data-marca="si"]';
const PISTA = ".tb-barra-pista";

const visible = (r: DOMRect) => r.width > 0.5 && r.height > 0.5;
const caja = (r: DOMRect | Rect): Caja => ({ x: r.left, y: r.top, w: r.right - r.left, h: r.bottom - r.top });

/** Dónde caben las herramientas: la caja de la lámina con su aire, sin bajar hasta la barra de controles. */
export function cajaDeLaSala(sala: HTMLElement): Caja | null {
  const c = sala.querySelector(".tb-pres-caja")?.getBoundingClientRect();
  if (!c || !visible(c)) return null;
  const s = sala.getBoundingClientRect();
  // Con la esfera de esquina no hay barra que dejar libre: su botón es un obstáculo más.
  const ctl = sala.querySelector(".tb-pres-ctl");
  const barra = ctl && !ctl.querySelector(".tb-sala-esquina") ? ctl.getBoundingClientRect() : undefined;
  // El aire de la sala alrededor de la caja también vale (como en el prototipo), hasta 4 px del borde.
  const arriba = Math.max(s.top + 4, c.top - 12);
  const abajo = barra && visible(barra) ? Math.min(s.bottom - 4, barra.top - 6) : Math.min(s.bottom - 4, c.bottom + 12);
  return { x: Math.max(s.left + 4, c.left - 12), y: arriba, w: Math.min(s.right - 4, c.right + 12) - Math.max(s.left + 4, c.left - 12), h: abajo - arriba };
}

/** ¿La parte de una opción es una marca de dato (una barra, un sector, un punto) y no un texto? */
const esDato = (el: Element): boolean => el instanceof SVGElement || !(el.textContent ?? "").trim();

/** ¿El elemento se ve? Con `checkVisibility` donde existe (cuenta `visibility` y la opacidad cero de un ancestro). */
function seVe(el: Element): boolean {
  const ver = (el as Element & { checkVisibility?: (o?: { opacityProperty?: boolean; visibilityProperty?: boolean }) => boolean }).checkVisibility;
  return typeof ver === "function" ? ver.call(el, { opacityProperty: true, visibilityProperty: true }) : true;
}

/** La tinta de cada texto a la vista dentro de `raiz`: una caja por línea. Sin `Range` (las pruebas), la caja del elemento. */
export function tintaDeLosTextos(raiz: Element): Caja[] {
  const doc = raiz.ownerDocument;
  const l: Caja[] = [];
  if (typeof doc.createTreeWalker !== "function" || typeof doc.createRange !== "function") return l;
  const nodos = doc.createTreeWalker(raiz, 4 /* NodeFilter.SHOW_TEXT */);
  const rango = doc.createRange();
  for (let n = nodos.nextNode(); n; n = nodos.nextNode()) {
    const padre = n.parentElement;
    if (!padre || !(n.nodeValue ?? "").trim() || padre.closest(SIN_LUGAR) || !seVe(padre)) continue;
    rango.selectNodeContents(n);
    const lineas = typeof rango.getClientRects === "function" ? [...rango.getClientRects()].filter(visible) : [];
    for (const r of lineas) l.push(caja(r));
  }
  return l;
}

/** Lo que no conviene tapar en la escena a la vista. */
export function obstaculosDeLaSala(sala: HTMLElement): Obstaculo[] {
  const l: Obstaculo[] = [];
  const poner = (el: Element, tipo: TipoDeObstaculo) => {
    const r = el.getBoundingClientRect();
    if (visible(r)) l.push({ ...caja(r), tipo });
  };
  const capa = sala.querySelector(".tb-pres-lamina.is-escena .tb-esc-capa:not(.is-saliendo)");
  sala.querySelectorAll(".tb-pres-ctl").forEach((n) => poner(n, "control"));
  if (!capa) return l;
  capa.querySelectorAll(CONTROLES_DE_LA_SALA).forEach((n) => poner(n, "control"));
  // Todo texto del gráfico, por su tinta: no se tapa.
  capa.querySelectorAll(CON_TEXTO).forEach((n) => {
    // Un bloque dentro de otro ya se recorrió con el de afuera.
    if (n.parentElement?.closest(CON_TEXTO)) return;
    for (const c of tintaDeLosTextos(n)) l.push({ ...c, tipo: "control" });
  });
  // Las marcas: una barra, un sector o un punto es dato (su texto ya se contó por su tinta).
  capa.querySelectorAll(`.tb-esc-bloque ${MARCA}`).forEach((m) => {
    const partes = [...m.querySelectorAll(`:scope > :not(${PISTA}), :scope > ${PISTA} > *`)];
    for (const p of partes.length ? partes : [m]) if (esDato(p)) poner(p, "dato");
  });
  return l;
}

/** El cuerpo de un gráfico (su caja en pantalla). */
export function cajaDelGrafico(slot: Element | null): Caja | null {
  const r = slot?.getBoundingClientRect();
  return r && visible(r) ? caja(r) : null;
}

/** Dónde queda en pantalla lo que cambia: una ficha del marco o el gráfico. */
export function lugarDe(sala: HTMLElement, clave: string | null, l: "comparar" | "filtro" | "total" | "lado" | "forma" | "grafico"): Rect | null {
  const capa = sala.querySelector(".tb-pres-lamina.is-escena .tb-esc-capa:not(.is-saliendo)");
  if (!capa) return null;
  const sel: Record<typeof l, string> = {
    comparar: '.tb-esc-cond[data-ficha="comparar"]',
    filtro: '.tb-esc-cond[data-ficha^="filtro"], .tb-esc-cond[data-ficha="otro-filtro"]',
    total: '.tb-esc-cond[data-ficha="total"]',
    lado: '.tb-esc-cond[data-ficha="lado"]',
    forma: ".tb-esc-bloque-fichas, .tb-esc-conds .tb-ficha",
    grafico: "",
  };
  const ficha = sel[l] ? capa.querySelector(sel[l]) : null;
  const slot = clave ? capa.querySelector(`[data-esc-clave="${clave.replace(/["\\]/g, "\\$&")}"]`) : capa.querySelector(".tb-esc-bloque.is-enfocable");
  const r = (ficha ?? slot)?.getBoundingClientRect();
  return r && visible(r) ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom } : null;
}
