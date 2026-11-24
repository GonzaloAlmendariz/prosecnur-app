/**
 * El viaje entre escenas, "vuelo con reacomodo" (decisión del dueño del 2026-11-22; prototipo
 * aprobado, `escenario.js`, `ir`, `entrar`, `salir`, `ladoDeEntrada`).
 *
 * - Un bloque que sigue en la escena siguiente se desplaza y cambia de tamaño: se anima su caja
 *   (izquierda, arriba, ancho y alto), así el contenido se vuelve a dibujar en cada cuadro a su
 *   tamaño real y nunca se amplía como imagen.
 * - Los que salen se desvanecen; los que entran llegan desde el lado en que están en la página.
 * - Mismo encuadre con otro estado: la cámara no se mueve (las barras van del valor anterior al
 *   nuevo con su propia animación).
 * - Otra página, una escena con clase, `movimiento.llegada = "fundido"` o el movimiento reducido
 *   del sistema: fundido.
 * - Una sola curva y de 450 a 600 ms; `por_partes` escalona las entradas 60 ms.
 *
 * Todo se mide por layout (`offsetLeft`/`offsetTop`/`offsetWidth`/`offsetHeight` por la cadena de
 * `offsetParent`), nunca con `getBoundingClientRect`, que incluye los transforms en curso: una
 * entrada a medio camino no debe leerse como un desplazamiento.
 */

import type { Escena } from "../modelo/tipos";
import type { Caja } from "./reparto";

export const DURACION_DE_VUELO_MS = 520;
export const DURACION_DE_SALIDA_MS = 180;
/** Fundido en dos tiempos: primero sale la escena anterior y después entra la nueva (nunca dos titulares a la vez). */
export const DURACION_DE_FUNDIDO_MS = 560;
/** Las entradas esperan a que empiece el vuelo y, por partes, se escalonan. */
export const RETRASO_DE_ENTRADA_MS = 140;
export const ESCALON_POR_PARTES_MS = 60;
const TOPE_DEL_ESCALON_MS = 300;
/** La curva única del recorrido (`--motion-ease-out`). */
export const CURVA_DE_VUELO = "cubic-bezier(0.23, 1, 0.32, 1)";

export type Llegada = "corte" | "fundido" | "viaje" | "estado";

const claves = (e: Escena) => e.encuadre.bloques.map((b) => `${b.lado ?? "u"}~${b.bloque}`).sort().join("|");

/** Cómo se llega de una escena a otra. */
export function llegadaEntre(previa: Escena | null, actual: Escena, movimientoReducido: boolean): Llegada {
  if (!previa || previa.id === actual.id) return "corte";
  if (movimientoReducido || actual.movimiento.llegada === "fundido" || previa.clase !== null || actual.clase !== null) return "fundido";
  const pa = previa.encuadre.pagina;
  const pb = actual.encuadre.pagina;
  if (pa !== null && pb !== null && pa !== pb) return "fundido";
  if (previa.composicion === actual.composicion && claves(previa) === claves(actual) && previa.division === actual.division) return "estado";
  return "viaje";
}

/** Retraso de la entrada `orden` (0, 1, 2...). */
export function retrasoDeEntrada(orden: number, porPartes: boolean): number {
  return RETRASO_DE_ENTRADA_MS + (porPartes ? Math.min(orden * ESCALON_POR_PARTES_MS, TOPE_DEL_ESCALON_MS) : 0);
}

type Punto = { x: number; y: number };
const centro = (c: Caja): Punto => ({ x: c.x + c.w / 2, y: c.y + c.h / 2 });

/**
 * Desplazamiento desde el que entra un bloque: del lado de la página en que está respecto de lo que
 * mostraba la escena anterior (prototipo, `ladoDeEntrada`). Sin referencia, sube desde abajo.
 */
export function ladoDeEntrada(lugar: Caja | null, anteriores: readonly Caja[]): [number, number] {
  if (!lugar) return [0, 28];
  const c = centro(lugar);
  if (!anteriores.length) return [0, 28];
  const ref = anteriores.map(centro).reduce((s, p) => ({ x: s.x + p.x / anteriores.length, y: s.y + p.y / anteriores.length }), { x: 0, y: 0 });
  const dx = c.x - ref.x;
  const dy = c.y - ref.y;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1) return [0, 28];
  return Math.abs(dx) >= Math.abs(dy) * 1.2 ? [Math.sign(dx) * 72, 0] : [0, Math.sign(dy) * 56];
}

/** Caja de un elemento por layout, relativa a `hasta` (un ancestro posicionado). */
export function cajaDeLayout(el: HTMLElement, hasta: HTMLElement): Caja {
  let x = 0;
  let y = 0;
  let nodo: HTMLElement | null = el;
  while (nodo && nodo !== hasta) {
    x += nodo.offsetLeft;
    y += nodo.offsetTop;
    const padre: Element | null = nodo.offsetParent;
    nodo = padre instanceof HTMLElement ? padre : null;
  }
  return { x, y, w: el.offsetWidth, h: el.offsetHeight };
}

const TOLERANCIA = 0.5;
export function mismaCaja(a: Caja, b: Caja): boolean {
  return Math.abs(a.x - b.x) <= TOLERANCIA && Math.abs(a.y - b.y) <= TOLERANCIA && Math.abs(a.w - b.w) <= TOLERANCIA && Math.abs(a.h - b.h) <= TOLERANCIA;
}

const enCurso = (el: HTMLElement): Animation[] =>
  typeof el.getAnimations === "function" ? el.getAnimations().filter((a) => a.playState === "running") : [];

/** La caja a mitad de camino entre dos, en la fracción `t`. */
const entre = (a: Caja, b: Caja, t: number): Caja => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, w: a.w + (b.w - a.w) * t, h: a.h + (b.h - a.h) * t });
const sePisan = (a: Caja, b: Caja): boolean => a.x < b.x + b.w - 1 && b.x < a.x + a.w - 1 && a.y < b.y + b.h - 1 && b.y < a.y + a.h - 1;

/**
 * Claves de los bloques que se cruzan al volar: dos vuelos cuyas cajas se pisan en algún momento del camino (se mira
 * al cuarto, a la mitad y a tres cuartos). El contenido de esos bloques se funde a mitad de vuelo para que sus textos
 * no se monten (escena 4 a 5 de la revisión del 2026-11-23).
 */
export function seCruzan(vuelos: ReadonlyMap<string, { desde: Caja; hasta: Caja }>): Set<string> {
  const out = new Set<string>();
  const lista = [...vuelos.entries()];
  for (let i = 0; i < lista.length; i += 1)
    for (let j = i + 1; j < lista.length; j += 1) {
      const [ka, a] = lista[i];
      const [kb, b] = lista[j];
      if ([0.25, 0.5, 0.75].some((t) => sePisan(entre(a.desde, a.hasta, t), entre(b.desde, b.hasta, t)))) {
        out.add(ka);
        out.add(kb);
      }
    }
  return out;
}

const px = (c: Caja): Keyframe => ({ left: `${c.x}px`, top: `${c.y}px`, width: `${c.w}px`, height: `${c.h}px` });

export type PasoDeVuelo = {
  /** Escenario (`.tb-esc`): los bloques se miden contra él. */
  raiz: HTMLElement;
  /** Caja de cada bloque al terminar la escena anterior, por su clave. */
  antes: Map<string, Caja>;
  llegada: Llegada;
  porPartes: boolean;
  /** Desde dónde entra cada bloque nuevo. */
  entradaDe: (clave: string) => [number, number];
  /** Se corre con las cajas ya en su lugar final y antes de animar (el ajuste de cada bloque a su caja). */
  antesDeAnimar?: () => void;
  /** Curva del vuelo (la del recorrido, si no se pide otra). */
  curva?: string;
};

/**
 * Anima el paso a la escena recién dibujada y devuelve la caja final de cada bloque (la que la
 * escena siguiente usa como `antes`). Un bloque que ya volaba sale desde donde va (su caja de
 * layout en ese instante); uno quieto, desde la que tenía.
 */
export function volar({ raiz, antes, llegada, porPartes, entradaDe, antesDeAnimar, curva = CURVA_DE_VUELO }: PasoDeVuelo): Map<string, Caja> {
  const nodos = [...raiz.querySelectorAll<HTMLElement>("[data-esc-clave]")];
  const desde = new Map<string, Caja>();
  for (const el of nodos) {
    const clave = el.dataset.escClave ?? "";
    const vuela = enCurso(el);
    // A medio vuelo, el layout ya refleja dónde va: de ahí sale.
    if (vuela.length) desde.set(clave, cajaDeLayout(el, raiz));
    else if (antes.has(clave)) desde.set(clave, antes.get(clave) as Caja);
    for (const a of vuela) {
      // Cancelar rechaza su `finished`: se atiende para que no quede como rechazo sin manejar.
      Promise.resolve(a.finished).catch(() => undefined);
      a.cancel();
    }
  }
  antesDeAnimar?.();
  const despues = new Map<string, Caja>();
  for (const el of nodos) despues.set(el.dataset.escClave ?? "", cajaDeLayout(el, raiz));
  const vuelos = new Map<string, { desde: Caja; hasta: Caja }>();
  if (llegada === "viaje") {
    for (const [clave, fin] of despues) {
      const inicio = desde.get(clave);
      if (inicio && !mismaCaja(inicio, fin)) vuelos.set(clave, { desde: inicio, hasta: fin });
    }
  }
  const cruzados = seCruzan(vuelos);
  let orden = 0;
  for (const el of nodos) {
    const clave = el.dataset.escClave ?? "";
    const fin = despues.get(clave) as Caja;
    if (typeof el.animate !== "function") continue;
    const inicio = desde.get(clave);
    if (llegada === "viaje" && inicio && !mismaCaja(inicio, fin)) {
      el.animate([px(inicio), px(fin)], { duration: DURACION_DE_VUELO_MS, easing: curva });
      if (cruzados.has(clave)) {
        // El contenido se funde a mitad de vuelo y reaparece al llegar: dos bloques que se cruzan no montan sus textos.
        const contenido = [...el.children].filter((c): c is HTMLElement => c instanceof HTMLElement);
        for (const c of contenido) {
          if (typeof c.animate === "function") {
            c.animate([{ opacity: 1 }, { opacity: 0, offset: 0.3 }, { opacity: 0, offset: 0.55 }, { opacity: 1 }], { duration: DURACION_DE_VUELO_MS, easing: "linear" });
          }
        }
      }
    } else if (llegada === "viaje" && !inicio) {
      const [dx, dy] = entradaDe(clave);
      el.animate([{ opacity: 0, transform: `translate(${dx}px, ${dy}px)` }, { opacity: 1, transform: "none" }], {
        duration: DURACION_DE_VUELO_MS,
        delay: retrasoDeEntrada(orden, porPartes),
        easing: CURVA_DE_VUELO,
        fill: "backwards",
      });
      orden += 1;
    }
  }
  return despues;
}
