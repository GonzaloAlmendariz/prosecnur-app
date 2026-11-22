/**
 * Reglas del movimiento del tablero (diseño, sección 6; plan, etapa E4). La
 * animación explica un cambio: de dónde viene un bloque, qué cifra cambió. Las
 * duraciones y curvas salen de los tokens de la casa (`--motion-*` de `tokens.css` y
 * `movimiento.css`, que el visor también carga); aquí solo se leen y se combinan.
 *
 * - Entrada escalonada: pasos de 30 ms, tope de 3 pasos (90 ms, contrato `movimiento`).
 * - Una cifra que cambia de corte va del valor anterior al nuevo, nunca pasa por cero.
 * - Una cifra oculta o que aparece por primera vez con filtro no cuenta: se ve su estado final.
 * - Con movimiento reducido no hay desplazamientos ni conteos.
 *
 * Puro: sin React, sin `src/lib`. Lo prueba `movimiento.test.ts`.
 */

import type { ObjetoLibre } from "./tipos";

/** Retardo entre un bloque y el siguiente al entrar, en ms. El escalón sale de `escalonDe`. */
export const PASO_DE_ESCALONADO_MS = 30;
export const TOPE_DE_ESCALONES = 3;

/** Escalón de entrada del bloque `i` en orden de lectura: 0, 1, 2, 3, 3, 3… */
export function escalonDe(i: number): number {
  return Math.max(0, Math.min(TOPE_DE_ESCALONES, Math.floor(i)));
}

/** `cubic-bezier(0.23, 1, 0.32, 1)` (`--motion-ease-out`) aproximada para el conteo en JS. */
export function curvaSalida(t: number): number {
  const x = Math.max(0, Math.min(1, t));
  return 1 - (1 - x) ** 4;
}

/** Valor de una cifra a la fracción `t` del recorrido, de `desde` a `hasta`. */
export function valorEnElTiempo(desde: number, hasta: number, t: number): number {
  if (t >= 1) return hasta;
  return desde + (hasta - desde) * curvaSalida(t);
}

/**
 * ¿La cifra cuenta de un valor a otro? Solo si hay un valor anterior y uno nuevo,
 * son distintos y no se pidió movimiento reducido. Una cifra oculta (`null`) nunca
 * cuenta hacia un valor.
 */
export function deberiaContar(anterior: number | null, nuevo: number | null, reducido: boolean): boolean {
  return !reducido && anterior !== null && nuevo !== null && Number.isFinite(anterior) && Number.isFinite(nuevo) && anterior !== nuevo;
}

/** Sentido de un cambio de página: 1 hacia adelante, -1 hacia atrás, 0 si no hay página anterior. */
export function sentidoDeCambio(ids: readonly string[], anterior: string | null, nueva: string): -1 | 0 | 1 {
  if (anterior === null || anterior === nueva) return 0;
  const a = ids.indexOf(anterior);
  const b = ids.indexOf(nueva);
  if (a < 0 || b < 0) return 0;
  return b > a ? 1 : -1;
}

/** Una duración de token ("220ms", "0.42s") en milisegundos, o el respaldo. */
export function milisegundos(valor: string, respaldo: number): number {
  const t = valor.trim();
  const n = Number.parseFloat(t);
  if (!Number.isFinite(n)) return respaldo;
  return t.endsWith("ms") ? n : t.endsWith("s") ? n * 1000 : n;
}

/** Duración de un token de movimiento leído del documento (`--motion-dur-base`). */
export function duracionDeToken(nombre: string, respaldo: number): number {
  if (typeof document === "undefined") return respaldo;
  return milisegundos(getComputedStyle(document.documentElement).getPropertyValue(nombre), respaldo);
}

/** Curva de un token de movimiento (`--motion-ease-out`), para la Web Animations API. */
export function curvaDeToken(nombre: string, respaldo = "ease-out"): string {
  if (typeof document === "undefined") return respaldo;
  return getComputedStyle(document.documentElement).getPropertyValue(nombre).trim() || respaldo;
}

// --- Animación de cada bloque (grupo Animación del inspector, E5) ------------

export type EntradaDelBloque = "sube" | "aparece" | "ninguna";
export const ENTRADAS: readonly (readonly [EntradaDelBloque, string])[] = [
  ["sube", "Sube"],
  ["aparece", "Aparece"],
  ["ninguna", "Sin animación"],
];
export const DURACION_MINIMA = 200;
export const DURACION_MAXIMA = 800;
export const PASO_DE_DURACION = 50;

export type AnimacionDelBloque = { entrada: EntradaDelBloque; duracion: number; transicion: boolean };
export const ANIMACION_DE_PARTIDA: AnimacionDelBloque = { entrada: "sube", duracion: 400, transicion: true };

/** Duración acotada a 200..800 ms en pasos de 50. */
export function duracionValida(ms: number): number {
  if (!Number.isFinite(ms)) return ANIMACION_DE_PARTIDA.duracion;
  const acotada = Math.max(DURACION_MINIMA, Math.min(DURACION_MAXIMA, ms));
  return Math.round(acotada / PASO_DE_DURACION) * PASO_DE_DURACION;
}

/** Lo que el bloque declara en `animacion` ("subir" es la forma del documento de partida), con el de partida en lo que falta. */
export function leerAnimacion(animacion: Readonly<Record<string, unknown>>): AnimacionDelBloque {
  const e = animacion.entrada;
  const entrada: EntradaDelBloque = e === "aparece" || e === "ninguna" ? e : e === "sube" || e === "subir" ? "sube" : ANIMACION_DE_PARTIDA.entrada;
  const d = animacion.duracion;
  return {
    entrada,
    duracion: typeof d === "number" ? duracionValida(d) : ANIMACION_DE_PARTIDA.duracion,
    transicion: typeof animacion.transicion === "boolean" ? animacion.transicion : ANIMACION_DE_PARTIDA.transicion,
  };
}

/** `animacion` con un cambio; lo que vuelve al de partida no se escribe. */
export function conAnimacion(animacion: Readonly<ObjetoLibre>, parche: Partial<AnimacionDelBloque>): ObjetoLibre {
  const actual = { ...leerAnimacion(animacion), ...parche };
  actual.duracion = duracionValida(actual.duracion);
  const salida: ObjetoLibre = { ...animacion };
  for (const k of ["entrada", "duracion", "transicion"] as const) {
    if (actual[k] === ANIMACION_DE_PARTIDA[k]) delete salida[k];
    else salida[k] = actual[k];
  }
  return salida;
}

/** Resumen del grupo cerrado: "Sube, 400 ms" o "Sin animación". */
export function resumenDeAnimacion(a: AnimacionDelBloque): string {
  if (a.entrada === "ninguna") return "Sin animación";
  return `${ENTRADAS.find(([k]) => k === a.entrada)?.[1] ?? "Sube"}, ${a.duracion} ms`;
}
