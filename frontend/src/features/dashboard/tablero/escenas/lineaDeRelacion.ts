/**
 * Relación entre dos gráficos (diseño del gráfico en foco, secciones 1 y 3; prototipo, `relacion.js`): una línea sale de la
 * opción elegida en la fuente y llega al gráfico que esa opción filtra.
 *
 * No se guarda: se deduce. Dos gráficos lado a lado con un filtro de la escena sobre la pregunta del primero (la fuente, que no
 * se filtra a sí misma y marca su opción) y que sí filtra al segundo son una relación, en foco y en una escena guardada.
 *
 * Geometría por layout, como el vuelo: con las cajas en su lugar final y antes de animar. Superficie publicada: sin store, sin
 * `src/lib`, `src/api` ni `src/components`. Lo prueba `lineaDeRelacion.test.ts`.
 */

import { variablesPropias } from "../modelo/corteDeBloque";
import type { EntradaResuelta, EscenaResuelta } from "./entradas";
import { cajaDeLayout } from "./vuelo";

export type RelacionDeEscena = { origen: string; destino: string; variable: string; codigo: string };

/** La relación entre dos gráficos, si el primero es la fuente de un filtro del segundo. */
export function relacionEntre(fuente: EntradaResuelta, destino: EntradaResuelta): RelacionDeEscena | null {
  if (!fuente.original || !destino.original || fuente.clave === destino.clave) return null;
  const deLaFuente = fuente.original.consulta?.variables ?? [];
  const suyas = variablesPropias(destino.original);
  const f = fuente.filtro.find((x) => deLaFuente.length === 1 && deLaFuente[0] === x.variable && !suyas.has(x.variable) && destino.filtro.some((y) => y.variable === x.variable && y.codigo === x.codigo));
  return f ? { origen: fuente.clave, destino: destino.clave, variable: f.variable, codigo: f.codigo } : null;
}

/** La relación de una escena sin nada en vivo: dos gráficos lado a lado, sin comparar; el principal es la fuente. */
export function relacionDeLaEscena(r: EscenaResuelta): RelacionDeEscena | null {
  if (r.escena.composicion !== "dos-lado" || r.entradas.length !== 2 || r.escena.estado.comparar !== null) return null;
  return relacionEntre(r.entradas[0], r.entradas[1]);
}

/** La línea, en unidades de lámina: de la opción (x1, y1) al borde del otro gráfico (x2, y2), con su llave de `a` a `b`. */
export type Linea = { x1: number; y1: number; x2: number; y2: number; a: number; b: number };

type Franja = { y: number; h: number };

/** Geometría pura de la línea: los dos bloques, la fila de la opción y el cuerpo del destino. */
export function lineaDe(fuente: { x: number; w: number }, destino: { x: number }, fila: Franja, cuerpo: Franja): Linea {
  return { x1: fuente.x + fuente.w, y1: fila.y + fila.h / 2, x2: destino.x, y2: cuerpo.y + cuerpo.h / 2, a: cuerpo.y + 4, b: cuerpo.y + cuerpo.h - 4 };
}

/** Los trazos de la línea. En un canal angosto (una escena guardada) los puntos van más cerca de los gráficos. */
export function trazosDe(g: Linea): { linea: string; llave: string; x1: number; x2: number } {
  const angosto = g.x2 - g.x1 < 60;
  const x1 = g.x1 + (angosto ? 9 : 12);
  const x2 = g.x2 - (angosto ? 13 : 16);
  const mx = (x1 + x2) / 2;
  const n = (v: number) => v.toFixed(1);
  return { linea: `M${n(x1)} ${n(g.y1)}C${n(mx)} ${n(g.y1)} ${n(mx)} ${n(g.y2)} ${n(x2)} ${n(g.y2)}`, llave: `M${n(x2)} ${n(g.a)}V${n(g.b)}`, x1, x2 };
}

export const lineaEntre = (a: Linea, b: Linea, t: number): Linea => {
  const v = (k: keyof Linea) => a[k] + (b[k] - a[k]) * t;
  return { x1: v("x1"), y1: v("y1"), x2: v("x2"), y2: v("y2"), a: v("a"), b: v("b") };
};

const escapar = (v: string) => v.replace(/["\\]/g, "\\$&");
const slotDe = (raiz: HTMLElement, clave: string) => raiz.querySelector<HTMLElement>(`.tb-esc-bloque[data-esc-clave="${escapar(clave)}"]`);

/** Dentro de un bloque que lleva su propia escala (`zoom`), la franja de un elemento en unidades de lámina. */
function franjaDe(el: Element, slot: HTMLElement, caja: { y: number; h: number }): Franja {
  const s = slot.getBoundingClientRect();
  const r = el.getBoundingClientRect();
  const k = s.height / (caja.h || 1) || 1;
  return { y: caja.y + (r.top - s.top) / k, h: r.height / k };
}

/** Mide la línea entre los dos gráficos ya ajustados, o `null` si alguno no está. */
export function medirLinea(raiz: HTMLElement, r: RelacionDeEscena): Linea | null {
  const f = slotDe(raiz, r.origen);
  const d = slotDe(raiz, r.destino);
  if (!f || !d) return null;
  const cf = cajaDeLayout(f, raiz);
  const cd = cajaDeLayout(d, raiz);
  const ancla = f.querySelector(`[data-ancla="${escapar(r.codigo)}"]`);
  const cuerpo = d.querySelector(".tb-bloque-cuerpo") ?? d.querySelector(".tb-lam-bloque") ?? d;
  return lineaDe(cf, cd, ancla ? franjaDe(ancla, f, cf) : { y: cf.y, h: cf.h }, franjaDe(cuerpo, d, cd));
}
