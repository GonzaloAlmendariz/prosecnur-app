/**
 * Medidor de las escenas del arnés (solo desarrollo): revisa en pantalla lo que el escenario promete y que
 * `visualIssues` no ve.
 *
 * - `fuera_de_zona`: un bloque sale de la zona de evidencia (entre el titular y el pie).
 * - `pisa_vecino`: dos bloques de la escena se pisan.
 * - `fuera_de_celda`: el contenido de un bloque sale de su caja (desborda en ancho o alto, o un descendiente
 *   visible queda fuera).
 * - `texto_cortado`: el titular, un rótulo, el texto de apoyo, una cita o la columna y la franja no caben.
 * - `capa_pisa_bloque`: la columna de texto o la franja pisan un bloque.
 *
 * Las medidas son de la escena ya quieta, en píxeles de escena (1280 x 720): se descuenta la escala del marco.
 */

import { SELECTOR_DE_FILAS } from "../escenas/ajuste";
import { zonaDeLaEscena, type Caja } from "../escenas/reparto";

export type HallazgoDeEscena = { codigo: "fuera_de_zona" | "pisa_vecino" | "fuera_de_celda" | "texto_cortado" | "capa_pisa_bloque"; detalle: string };
export type MedidaDeEscena = { escena: string; bloques: number; hallazgos: HallazgoDeEscena[] };

const TOLERANCIA = 1.5;

function medidor(esc: HTMLElement): (el: Element) => Caja {
  const base = esc.getBoundingClientRect();
  const k = base.width / (esc.offsetWidth || 1280) || 1;
  return (el) => {
    const r = el.getBoundingClientRect();
    return { x: (r.left - base.left) / k, y: (r.top - base.top) / k, w: r.width / k, h: r.height / k };
  };
}

const visible = (el: Element): boolean => {
  if (el.closest("[hidden], [data-oculto]")) return false;
  const s = getComputedStyle(el);
  if (s.display === "none" || s.visibility === "hidden" || (s.opacity !== "" && Number(s.opacity) === 0)) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0.5 && r.height > 0.5;
};

/** Lo que se ve de un elemento: su caja recortada por los antepasados que recortan, hasta `tope` (sin incluirlo). */
function visibleDentro(el: Element, tope: Element, caja: (e: Element) => Caja): Caja | null {
  let c = caja(el);
  for (let p = el.parentElement; p && p !== tope; p = p.parentElement) {
    const s = getComputedStyle(p);
    if (s.overflowX === "visible" && s.overflowY === "visible") continue;
    const r = caja(p);
    const x1 = s.overflowX === "visible" ? c.x : Math.max(c.x, r.x);
    const y1 = s.overflowY === "visible" ? c.y : Math.max(c.y, r.y);
    const x2 = s.overflowX === "visible" ? c.x + c.w : Math.min(c.x + c.w, r.x + r.w);
    const y2 = s.overflowY === "visible" ? c.y + c.h : Math.min(c.y + c.h, r.y + r.h);
    if (x2 - x1 < 0.5 || y2 - y1 < 0.5) return null;
    c = { x: x1, y: y1, w: x2 - x1, h: y2 - y1 };
  }
  return c;
}

const pisan = (a: Caja, b: Caja) => a.x < b.x + b.w - TOLERANCIA && b.x < a.x + a.w - TOLERANCIA && a.y < b.y + b.h - TOLERANCIA && b.y < a.y + a.h - TOLERANCIA;
const fuera = (a: Caja, b: Caja) => a.x < b.x - TOLERANCIA || a.y < b.y - TOLERANCIA || a.x + a.w > b.x + b.w + TOLERANCIA || a.y + a.h > b.y + b.h + TOLERANCIA;
const nombre = (el: Element) => `${el.tagName.toLowerCase()}.${[...el.classList].join(".")}`;
const desborda = (el: HTMLElement) => el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1;
/**
 * ¿El elemento recorta lo que no le cabe? Un texto con desborde visible no se corta (los trazos de una letra con
 * serifa pasan unos píxeles de su caja y no por eso falta texto): solo cuenta si recorta o limita sus líneas.
 */
const recorta = (el: HTMLElement): boolean => {
  const s = getComputedStyle(el);
  const lineas = s.getPropertyValue("-webkit-line-clamp") || s.getPropertyValue("line-clamp");
  return s.overflowX !== "visible" || s.overflowY !== "visible" || (lineas !== "" && lineas !== "none");
};

/** La zona más alta que puede tener una escena: la de un titular en una línea. */
const ZONA_MAYOR = zonaDeLaEscena({ titular: "", subtitulo: "" });

/** Mide una escena con bloques (`.tb-esc`). Las escenas con clase son láminas y las mide el arnés de láminas. */
export function medirEscena(esc: HTMLElement): MedidaDeEscena {
  const caja = medidor(esc);
  const hallazgos: HallazgoDeEscena[] = [];
  const slots = [...esc.querySelectorAll<HTMLElement>(".tb-esc-bloque")].filter(visible);
  const cajas = slots.map((s) => ({ s, c: caja(s), clave: s.dataset.escClave ?? "zona" }));
  for (const { c, clave } of cajas) if (fuera(c, ZONA_MAYOR)) hallazgos.push({ codigo: "fuera_de_zona", detalle: clave });
  for (let i = 0; i < cajas.length; i += 1)
    for (let j = i + 1; j < cajas.length; j += 1) if (pisan(cajas[i].c, cajas[j].c)) hallazgos.push({ codigo: "pisa_vecino", detalle: `${cajas[i].clave} y ${cajas[j].clave}` });
  for (const { s, c, clave } of cajas) {
    const salen = [...s.querySelectorAll<HTMLElement>("*")]
      .filter((el) => {
        if (!visible(el) || el.closest(".tb-detalle")) return false;
        const v = visibleDentro(el, s, caja);
        return v !== null && fuera(v, c);
      })
      .map(nombre);
    // Una fila a la vista que su caja corta a la mitad: debía quedar fuera entera (y contarse en "y N más").
    // Una fila de rejilla (`display: contents`) se mide por sus celdas.
    const celdasDe = (f: HTMLElement): HTMLElement[] => (getComputedStyle(f).display === "contents" ? [...f.children].filter((c): c is HTMLElement => c instanceof HTMLElement) : [f]);
    const cortadas = [...s.querySelectorAll<HTMLElement>(SELECTOR_DE_FILAS)].filter((f) =>
      celdasDe(f).some((c) => {
        if (!visible(c)) return false;
        const v = visibleDentro(c, s, caja);
        return v !== null && v.h < caja(c).h - TOLERANCIA;
      }),
    );
    if (cortadas.length) hallazgos.push({ codigo: "fuera_de_celda", detalle: `${clave}: ${cortadas.length} ${cortadas.length === 1 ? "fila cortada" : "filas cortadas"} a la mitad` });
    if (salen.length) hallazgos.push({ codigo: "fuera_de_celda", detalle: `${clave}: ${[...new Set(salen)].slice(0, 3).join(" ")}` });
    else if (recorta(s) && desborda(s)) hallazgos.push({ codigo: "fuera_de_celda", detalle: `${clave}: el contenido pide más de su caja` });
  }
  // El nombre de un bloque atenuado de la vista general (`.is-lugar`) va en una línea con elipsis a propósito: marca
  // un lugar, no se lee; una elipsis en una etiqueta es aceptable (C4). Los demás textos no se recortan.
  const textos = [...esc.querySelectorAll<HTMLElement>(".tb-esc-titular, .tb-esc-rot, .tb-esc-apoyo, .tb-esc-cita blockquote, .tb-esc-columna, .tb-esc-franja, .tb-esc-ficha")].filter(
    (t) => visible(t) && !t.closest(".is-lugar"),
  );
  for (const t of textos) if (recorta(t) && desborda(t)) hallazgos.push({ codigo: "texto_cortado", detalle: nombre(t) });
  if (esc.classList.contains("is-titular-largo")) hallazgos.push({ codigo: "texto_cortado", detalle: "titular en más de dos líneas" });
  for (const capa of [...esc.querySelectorAll<HTMLElement>(".tb-esc-columna, .tb-esc-franja")].filter(visible)) {
    const c = caja(capa);
    for (const b of cajas) if (pisan(c, b.c)) hallazgos.push({ codigo: "capa_pisa_bloque", detalle: `${nombre(capa)} sobre ${b.clave}` });
  }
  return { escena: esc.dataset.escena ?? "", bloques: slots.length, hallazgos };
}

/** Mide todas las escenas con bloques de la hoja. */
export function medirEscenas(raiz: ParentNode = document): MedidaDeEscena[] {
  return [...raiz.querySelectorAll<HTMLElement>(".tb-esc-capa:not(.is-saliendo) > .tb-esc")].map(medirEscena);
}
