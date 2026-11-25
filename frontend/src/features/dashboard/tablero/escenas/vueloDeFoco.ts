/**
 * El vuelo a foco y de vuelta (diseño, sección 4; guía del prototipo, "Movimiento"). Suma al vuelo de siempre
 * (`vuelo.ts`, que mueve la caja) lo que hace falta para que un gráfico cambie de tamaño sin verse ampliado como imagen:
 *
 * - La letra vuela con la caja: se anima la escala del bloque (`--lam-zoom`, registrada como número en `foco.css`).
 * - A la repisa: el gráfico baja a su silueta en la capa que sale, con su contenido fundido entre 120 y 250 ms. Desde la
 *   repisa, sube desde su silueta con el contenido fundido al final.
 * - Un cambio de forma (rótulo arriba o al lado, barras o mapa de calor) funde el dibujo anterior en 90 ms, quieto en su
 *   sitio, y el nuevo entra entre 102 y 340.
 *
 * Nada gira, rebota ni se escala. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

import type { Caja } from "./reparto";
import { CURVA_DEL_RECORRIDO } from "./movimientoDelRecorrido";
import { cajaDeLayout, DURACION_DE_VUELO_MS, mismaCaja } from "./vuelo";

/** La curva del foco: la única del recorrido (`movimientoDelRecorrido.ts`). */
export const CURVA_DE_FOCO = CURVA_DEL_RECORRIDO;
/** La letra de un gráfico reducido a su silueta, como escala de bloque. */
const LETRA_DE_SILUETA = 0.16;

/** Lo que se recuerda de cada gráfico quieto para el vuelo siguiente. */
export type Rastro = {
  letras: Map<string, number>;
  formas: Map<string, string>;
  /** Letra del rótulo o enunciado sobre el dibujo, en píxeles de lámina. */
  rotulos: Map<string, number>;
  /** Caja de cada silueta de la repisa, por la clave de su gráfico. */
  siluetas: Map<string, Caja>;
  /** Caja de cada pieza de la repisa, por la clave de su gráfico. */
  piezas: Map<string, Caja>;
};

const rastroVacio = (): Rastro => ({ letras: new Map(), formas: new Map(), rotulos: new Map(), siluetas: new Map(), piezas: new Map() });
export const SIN_RASTRO: Rastro = rastroVacio();

const piezasDe = (raiz: HTMLElement): [string, HTMLElement][] =>
  [...raiz.querySelectorAll<HTMLElement>(".tb-esc-rep")].flatMap((p): [string, HTMLElement][] => {
    const clave = p.querySelector<HTMLElement>("[data-esc-silueta]")?.dataset.escSilueta;
    return clave ? [[clave, p]] : [];
  });

const lugarDe = (slot: HTMLElement) => slot.querySelector<HTMLElement>(".tb-lam-bloque");

/** La escala de la letra que se ve ahora mismo (a medio vuelo, la del momento). */
function letraDe(slot: HTMLElement): number | null {
  const l = lugarDe(slot);
  if (!l) return null;
  const v = Number.parseFloat(getComputedStyle(l).getPropertyValue("--lam-zoom")) || Number.parseFloat(l.style.getPropertyValue("--lam-zoom"));
  return Number.isFinite(v) && v > 0 ? v : null;
}

const rotuloDe = (slot: HTMLElement) => slot.querySelector<HTMLElement>(":scope > .tb-esc-bloque-cab > .tb-esc-rot");
const letraDelRotulo = (slot: HTMLElement): number | null => {
  const r = rotuloDe(slot);
  const v = r ? Number.parseFloat(getComputedStyle(r).fontSize) : NaN;
  return Number.isFinite(v) ? v : null;
};

/** La forma del dibujo: su tipo, si va comparado y si el rótulo está arriba o al lado de su barra. */
export function formaDelDibujo(slot: HTMLElement): string {
  const l = lugarDe(slot);
  const rot = l?.querySelector<HTMLElement>(".tb-barra-rot, .tb-escala-rot, .tb-agrupada-rot, .tb-cruce-rot");
  const pista = l?.querySelector<HTMLElement>(".tb-barra-pista, .tb-escala-pista, .tb-agrupada-barras, .tb-cruce-fila > :last-child");
  const arriba = rot && pista ? rot.offsetTop + rot.offsetHeight <= pista.offsetTop + 1 : false;
  return `${l?.dataset.tipo ?? ""}|${slot.dataset.formaComparada ?? ""}|${arriba ? "arriba" : "lado"}`;
}

/**
 * Antes de medir: la letra y el contenido de los gráficos que todavía vuelan se cortan (una animación en curso manda sobre
 * el ajuste). Devuelve la letra que llevaban, desde donde sigue el vuelo nuevo.
 */
export function cortarLetras(raiz: HTMLElement): Map<string, number> {
  const out = new Map<string, number>();
  for (const [, p] of piezasDe(raiz)) {
    const curso = typeof p.getAnimations === "function" ? p.getAnimations().filter((a) => a.id === VUELO_DE_PIEZA) : [];
    for (const a of curso) {
      Promise.resolve(a.finished).catch(() => undefined);
      a.cancel();
    }
  }
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-esc-clave]").forEach((s) => {
    const l = lugarDe(s);
    const curso = [l, rotuloDe(s), ...s.children].flatMap((el) => (el && typeof el.getAnimations === "function" ? el.getAnimations() : [])).filter((a) => a.playState === "running" && !(typeof CSSAnimation !== "undefined" && a instanceof CSSAnimation) && !(typeof CSSTransition !== "undefined" && a instanceof CSSTransition));
    if (!curso.length) return;
    const z = letraDe(s);
    if (z !== null) out.set(s.dataset.escClave ?? "", z);
    for (const a of new Set(curso)) {
      Promise.resolve(a.finished).catch(() => undefined);
      a.cancel();
    }
  });
  return out;
}

export function leerRastro(raiz: HTMLElement): Rastro {
  const r = rastroVacio();
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-esc-clave]").forEach((s) => {
    const clave = s.dataset.escClave ?? "";
    const z = letraDe(s);
    if (z !== null) r.letras.set(clave, z);
    r.formas.set(clave, formaDelDibujo(s));
    const rot = letraDelRotulo(s);
    if (rot !== null) r.rotulos.set(clave, rot);
  });
  raiz.querySelectorAll<HTMLElement>("[data-esc-silueta]").forEach((s) => r.siluetas.set(s.dataset.escSilueta ?? "", cajaDeLayout(s, raiz)));
  for (const [clave, p] of piezasDe(raiz)) r.piezas.set(clave, cajaDeLayout(p, raiz));
  return r;
}

const VUELO_DE_PIEZA = "pieza-de-repisa";
const puedeAnimar = (el: Element | null): el is HTMLElement => el instanceof HTMLElement && typeof el.animate === "function";

/** Anima la letra y el contenido de los gráficos que vuelan en la capa que llega. `antes` es el rastro de la escena anterior. */
export function volarLetras(raiz: HTMLElement, antes: Rastro, cambiaron: ReadonlySet<string>): void {
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-esc-clave]").forEach((s) => {
    const clave = s.dataset.escClave ?? "";
    const l = lugarDe(s);
    if (!puedeAnimar(l)) return;
    const desdeSilueta = !antes.letras.has(clave) && antes.siluetas.has(clave);
    const inicio = desdeSilueta ? LETRA_DE_SILUETA : antes.letras.get(clave);
    const fin = Number.parseFloat(l.style.getPropertyValue("--lam-zoom"));
    if (inicio !== undefined && Number.isFinite(fin) && Math.abs(inicio - fin) > 0.005) {
      l.animate([{ "--lam-zoom": String(inicio) }, { "--lam-zoom": String(fin) }] as Keyframe[], { duration: DURACION_DE_VUELO_MS, easing: CURVA_DE_FOCO });
    }
    const rot = rotuloDe(s);
    const antesDelRotulo = desdeSilueta ? 2 : antes.rotulos.get(clave);
    const finDelRotulo = letraDelRotulo(s);
    if (puedeAnimar(rot) && antesDelRotulo !== undefined && finDelRotulo !== null && Math.abs(antesDelRotulo - finDelRotulo) > 0.2) {
      rot.animate([{ fontSize: `${antesDelRotulo}px` }, { fontSize: `${finDelRotulo}px` }], { duration: DURACION_DE_VUELO_MS, easing: CURVA_DE_FOCO });
    }
    const contenido = [...s.children].filter(puedeAnimar);
    if (desdeSilueta) for (const c of contenido) c.animate([{ opacity: 0 }, { opacity: 0, offset: 0.35 }, { opacity: 1, offset: 0.7 }, { opacity: 1 }], { duration: DURACION_DE_VUELO_MS, easing: "linear" });
    else if (cambiaron.has(clave)) l.animate([{ opacity: 0 }, { opacity: 0, offset: 0.3 }, { opacity: 1 }], { duration: 340, easing: "linear" });
  });
}

/** Las piezas que siguen en la repisa van a su nuevo lugar. */
export function volarPiezas(raiz: HTMLElement, antes: Rastro): void {
  for (const [clave, p] of piezasDe(raiz)) {
    const de = antes.piezas.get(clave);
    const a = cajaDeLayout(p, raiz);
    if (!de || mismaCaja(de, a) || !puedeAnimar(p)) continue;
    p.animate([{ left: `${de.x}px`, width: `${de.w}px` }, { left: `${a.x}px`, width: `${a.w}px` }], { id: VUELO_DE_PIEZA, duration: DURACION_DE_VUELO_MS, easing: CURVA_DE_FOCO });
  }
}

/** Los gráficos cuya forma cambió entre el rastro anterior y el de ahora. */
export const cambiosDeForma = (antes: Rastro, ahora: Rastro): Set<string> => new Set([...ahora.formas].filter(([k, f]) => antes.formas.has(k) && antes.formas.get(k) !== f).map(([k]) => k));

/**
 * Piezas del marco que salen, con lo que tardan. Los textos que van sobre la zona del gráfico (la cifra destacada, la
 * frase, la llamada de una anotación) salen antes de que el gráfico crezca bajo ellos: a los 180 ms del disparo la cifra
 * de la escena todavía se leía montada sobre las barras (inventario del 2026-11-25, 3.14).
 */
export const SALEN: readonly (readonly [string, number])[] = [
  [".tb-esc-cab", 150],
  [".tb-esc-foco-cab", 140],
  [".tb-esc-columna, .tb-esc-franja, .tb-esc-libre, .tb-lam-anots", 60],
  [".tb-esc-lateral, .tb-esc-repisa", 180],
];

/**
 * La capa que sale: los gráficos que bajan a la repisa vuelan a su silueta (`hacia`), los que cambiaron de forma se funden en
 * su sitio y lo demás se desvanece. La capa misma no se anima.
 */
export function animarSalida(capa: HTMLElement, hacia: ReadonlyMap<string, Caja>, cambiaron: ReadonlySet<string>): void {
  const raiz = capa.querySelector<HTMLElement>(".tb-esc");
  if (!raiz) return;
  // El dibujo de la capa que sale ya estaba: sus barras no vuelven a crecer.
  if (typeof raiz.getAnimations === "function") for (const a of raiz.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().endTime !== Infinity) a.finish();
  for (const [selector, ms] of SALEN) {
    raiz.querySelectorAll(selector).forEach((el) => {
      if (puedeAnimar(el)) el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: ms, easing: "linear", fill: "forwards" });
    });
  }
  raiz.querySelectorAll<HTMLElement>(".tb-esc-bloque[data-esc-clave]").forEach((s) => {
    if (s.hasAttribute("data-oculto") || !puedeAnimar(s)) return;
    const clave = s.dataset.escClave ?? "";
    const fin = hacia.get(clave);
    if (fin && !s.hasAttribute("data-tenue")) {
      const c = cajaDeLayout(s, raiz);
      const opciones = { duration: DURACION_DE_VUELO_MS, easing: CURVA_DE_FOCO, fill: "forwards" as const };
      s.animate([{ left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px` }, { left: `${fin.x}px`, top: `${fin.y}px`, width: `${fin.w}px`, height: `${fin.h}px` }], opciones);
      const l = lugarDe(s);
      const z = letraDe(s);
      if (puedeAnimar(l) && z !== null) l.animate([{ "--lam-zoom": String(z) }, { "--lam-zoom": String(LETRA_DE_SILUETA) }] as Keyframe[], opciones);
      const rot = rotuloDe(s);
      const suya = letraDelRotulo(s);
      if (puedeAnimar(rot) && suya !== null) rot.animate([{ fontSize: `${suya}px` }, { fontSize: "2px" }], opciones);
      for (const h of [...s.children].filter(puedeAnimar)) h.animate([{ opacity: 1 }, { opacity: 1, offset: 120 / 250 }, { opacity: 0 }], { duration: 250, easing: "linear", fill: "forwards" });
    } else {
      s.animate([{ opacity: 1 }, { opacity: 0 }], { duration: cambiaron.has(clave) ? 90 : 180, easing: "linear", fill: "forwards" });
    }
  });
}
