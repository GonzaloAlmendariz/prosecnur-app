/**
 * Valores que conservan su identidad cuando no cambian. El editor arma de nuevo, con cada cambio del documento, cosas
 * que casi nunca cambian (el contexto de un bloque, las listas de opciones de cada pregunta); con la identidad de antes
 * un bloque con `memo` no se vuelve a dibujar por un cambio ajeno.
 *
 * Archivo puro: lo prueba `estables.test.ts`.
 */

import type { Bloque } from "./tipos";

/** Igualdad por contenido hasta una profundidad; más abajo, por identidad. Las funciones, siempre por identidad. */
export function igualHasta(a: unknown, b: unknown, profundidad: number): boolean {
  if (Object.is(a, b)) return true;
  if (profundidad <= 0 || typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) if (!igualHasta(a[i], b[i], profundidad - 1)) return false;
    return true;
  }
  if (Object.getPrototypeOf(a) !== Object.getPrototypeOf(b)) return false;
  const ka = Object.keys(a);
  if (ka.length !== Object.keys(b).length) return false;
  for (const k of ka) {
    if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
    if (!igualHasta((a as Record<string, unknown>)[k], (b as Record<string, unknown>)[k], profundidad - 1)) return false;
  }
  return true;
}

/**
 * Devuelve, de los ya entregados, el que es igual al nuevo; si no hay, entrega el nuevo y lo recuerda. `previos` es de
 * quien llama (un `useRef`) y guarda los últimos `tope`.
 */
export function elDeAntes<T>(previos: T[], nuevo: T, profundidad: number, tope = 8): T {
  for (const previo of previos) if (igualHasta(previo, nuevo, profundidad)) return previo;
  previos.push(nuevo);
  if (previos.length > tope) previos.shift();
  return nuevo;
}

/**
 * El mismo dibujo: mismas partes y mismo tamaño. La columna y la fila no cuentan, porque ningún bloque las lee para
 * dibujarse; un bloque que solo cambió de lugar (lo movieron o cedió ante un vecino) no se vuelve a dibujar.
 */
export function mismoDibujo(a: Bloque, b: Bloque): boolean {
  if (a === b) return true;
  return (
    a.id === b.id &&
    a.tipo === b.tipo &&
    a.consulta === b.consulta &&
    a.aspecto === b.aspecto &&
    a.interaccion === b.interaccion &&
    a.animacion === b.animacion &&
    a.posicion.ancho === b.posicion.ancho &&
    a.posicion.alto === b.posicion.alto
  );
}

/** El mismo bloque para quien lo dibuja: mismas partes y misma posición, aunque el objeto sea otro. */
export function mismoBloque(a: Bloque, b: Bloque): boolean {
  if (a === b) return true;
  return (
    a.id === b.id &&
    a.tipo === b.tipo &&
    a.consulta === b.consulta &&
    a.aspecto === b.aspecto &&
    a.interaccion === b.interaccion &&
    a.animacion === b.animacion &&
    a.posicion.col === b.posicion.col &&
    a.posicion.fila === b.posicion.fila &&
    a.posicion.ancho === b.posicion.ancho &&
    a.posicion.alto === b.posicion.alto
  );
}
