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
/** Textos de un gráfico que no son una opción: su nombre y sus leyendas. */
const TEXTOS_DEL_GRAFICO = ".tb-esc-rot, .tb-esc-base";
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

/**
 * El tipo de una parte de una opción: una barra, un sector o un punto es dato; su rótulo, texto. Su cifra se guarda como
 * un control: la esfera no la tapa nunca (en el prototipo pesaba como texto y podía quedar debajo de una herramienta).
 */
function tipoDe(el: Element): TipoDeObstaculo {
  if (el instanceof SVGElement) return "dato";
  const t = (el.textContent ?? "").trim();
  if (!t) return "dato";
  return /\d/.test(t) ? "control" : "texto";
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
  capa.querySelectorAll(TEXTOS_DEL_GRAFICO).forEach((n) => poner(n, "texto"));
  capa.querySelectorAll(`.tb-esc-bloque ${MARCA}`).forEach((m) => {
    const partes = [...m.querySelectorAll(`:scope > :not(${PISTA}), :scope > ${PISTA} > *`)];
    if (!partes.length) return poner(m, tipoDe(m));
    partes.forEach((p) => poner(p, tipoDe(p)));
    return undefined;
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
