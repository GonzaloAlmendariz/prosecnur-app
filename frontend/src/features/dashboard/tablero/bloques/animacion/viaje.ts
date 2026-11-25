/**
 * Valores que viajan del estado anterior al nuevo (dona, pictograma): cada marca, emparejada por su clave (el código de
 * su opción), pasa de su valor anterior al nuevo con la curva y la duración de la superficie donde se dibuja. En la
 * página son las de la barra (`--motion-dur-slow`, `--motion-ease-in-out`); en Presentar, las del recorrido
 * (`--motion-recorrido`, `--motion-ease-recorrido`). Las dos llegan como `--tb-mov-dur` y `--tb-mov-curva`
 * (`animacion.css`), así que la barra, el arco y el cuadro llevan el mismo ritmo donde estén.
 *
 * Una marca que aparece viaja desde cero; una que se va, hasta cero, y deja de dibujarse al llegar. Ningún valor se
 * calcula: los intermedios son movimiento entre dos cifras publicadas.
 *
 * Puro: sin React ni DOM, salvo `ritmoDe`, que lee las dos variables del elemento.
 */

import { avanceDeLaCurva, DURACION_DEL_RECORRIDO_MS, PUNTOS_DE_LA_CURVA } from "../../escenas/movimientoDelRecorrido";
import { milisegundos } from "../../modelo/movimiento";

export type PuntosDeCurva = readonly [number, number, number, number];
export type Ritmo = { duracion: number; puntos: PuntosDeCurva };

/** Puntos de una curva `cubic-bezier(...)`; cualquier otra forma (o una lista vacía) da la curva del recorrido. */
export function puntosDeLaCurva(css: string): PuntosDeCurva {
  const m = /cubic-bezier\(\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*,\s*([-\d.]+)\s*\)/.exec(css);
  if (!m) return PUNTOS_DE_LA_CURVA;
  const p = [m[1], m[2], m[3], m[4]].map(Number);
  return p.every(Number.isFinite) ? [p[0], p[1], p[2], p[3]] : PUNTOS_DE_LA_CURVA;
}

/** El ritmo de la superficie del elemento (`--tb-mov-dur`, `--tb-mov-curva`); sin elemento, el del recorrido. */
export function ritmoDe(el: Element | null): Ritmo {
  if (!el || typeof getComputedStyle === "undefined") return { duracion: DURACION_DEL_RECORRIDO_MS, puntos: PUNTOS_DE_LA_CURVA };
  const estilo = getComputedStyle(el);
  return {
    duracion: milisegundos(estilo.getPropertyValue("--tb-mov-dur"), DURACION_DEL_RECORRIDO_MS),
    puntos: puntosDeLaCurva(estilo.getPropertyValue("--tb-mov-curva")),
  };
}

/**
 * ¿La superficie pide quietud? La página o la escena con `data-movimiento="reducido"` (la escena también lo pone cuando
 * se queda quieta) o el sistema con `prefers-reduced-motion`.
 */
export function quietoEn(el: Element | null): boolean {
  if (el?.closest('[data-movimiento="reducido"]')) return true;
  return typeof window !== "undefined" && Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
}

/**
 * Orden de las claves durante el viaje: las nuevas en su orden y, entre ellas, las que se van, detrás de la que las
 * precedía antes. Así un arco que desaparece se encoge en su sitio y no salta al final del anillo.
 */
export function ordenDelViaje(antes: readonly string[], ahora: readonly string[]): string[] {
  const nuevas = new Set(ahora);
  const salida = [...ahora];
  antes.forEach((clave, i) => {
    if (nuevas.has(clave) || salida.includes(clave)) return;
    // Detrás de la primera anterior que siga en la lista; si no hay, al inicio.
    let k = i - 1;
    while (k >= 0 && !salida.includes(antes[k])) k -= 1;
    salida.splice(k >= 0 ? salida.indexOf(antes[k]) + 1 : 0, 0, clave);
  });
  return salida;
}

/** Valores a la fracción de tiempo `t` (0 a 1) del viaje; lo que falta en un lado vale 0. */
export function valoresDelViaje(desde: ReadonlyMap<string, number>, hasta: ReadonlyMap<string, number>, orden: readonly string[], t: number, puntos: PuntosDeCurva = PUNTOS_DE_LA_CURVA): Map<string, number> {
  const avance = t >= 1 ? 1 : avanceDeLaCurva(t, puntos);
  return new Map(orden.map((clave) => {
    const de = desde.get(clave) ?? 0;
    const hacia = hasta.get(clave) ?? 0;
    return [clave, de + (hacia - de) * avance];
  }));
}

/** ¿Algún valor cambia? Con todo igual no hay viaje. */
export function hayViaje(desde: ReadonlyMap<string, number>, hasta: ReadonlyMap<string, number>): boolean {
  const claves = new Set([...desde.keys(), ...hasta.keys()]);
  for (const c of claves) if (Math.abs((desde.get(c) ?? 0) - (hasta.get(c) ?? 0)) > 1e-9) return true;
  return false;
}
