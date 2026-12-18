/**
 * Formas de un recorrido: la composición de su portada, sus separadores y su cierre (pedido de Gonzalo del
 * 2026-12-18: "no creo que esa sea la única forma de presentar una portada"). El estilo pone el fondo, la letra y el
 * pie; la paleta, los colores; la forma decide dónde va cada pieza de las láminas de apertura y de cierre.
 *
 * - clasica: titular a la izquierda y los casos del estudio en su columna (la de partida).
 * - institucional: la del PPT estándar de Pulso (pedido de Gonzalo del 2026-12-18): logos arriba con filete, rótulo
 *   de la sección en mayúsculas con un filete corto, fecha al pie de la portada y logos al pie del cierre.
 * - centrada: todo en el eje, con filetes; para un acto formal.
 * - bloque: un panel de color con la cifra o el número de la sección y el texto a su lado.
 * - indice: la portada lista las secciones del recorrido y cada separador marca la suya en esa lista.
 * - cifras: la portada abre con los datos del estudio en tres casillas y el separador muestra el avance.
 * - revista: titular muy grande abajo, datos en una franja arriba y el número de la sección de fondo.
 *
 * Toda forma reserva el lugar de los logos del estudio en la portada y en el cierre (`LogosDeApertura`); en las demás
 * láminas el logo sigue en la esquina que fija el patrón.
 *
 * Archivo puro: sin React ni la app. Lo comparten la app y el visor publicado.
 */

import { FORMA_DE_PARTIDA, FORMAS_RECORRIDO, type FormaRecorrido, type Maqueta, type Paso } from "./tipos";

export { FORMA_DE_PARTIDA, FORMAS_RECORRIDO, type FormaRecorrido };

export const NOMBRES_DE_FORMA: Readonly<Record<FormaRecorrido, string>> = {
  clasica: "Clásica",
  institucional: "Institucional",
  centrada: "Centrada",
  bloque: "Bloque de color",
  indice: "Índice",
  cifras: "Cifras clave",
  revista: "Revista",
};

/** Para qué sirve cada forma, en una línea (la galería y el selector la muestran bajo el nombre). */
export const USO_DE_FORMA: Readonly<Record<FormaRecorrido, string>> = {
  clasica: "Titular a la izquierda y los casos del estudio a la derecha.",
  institucional: "Como el PPT estándar de Pulso: logos arriba, rótulo de la sección y fecha.",
  centrada: "Titular, datos y ficha técnica al centro, con filetes.",
  bloque: "Un panel de color con la cifra o el número de la sección.",
  indice: "La portada lista las secciones y cada separador marca la suya.",
  cifras: "Casos, ámbito y periodo en casillas; el separador muestra el avance.",
  revista: "Titular muy grande y el número de la sección de fondo.",
};

export type ClaseDeApertura = Extract<Maqueta, "portada" | "separador" | "cierre" | "texto">;

/**
 * Las formas que cambian cada clase de lámina. Las seis valen para portada, separador y cierre. En la de texto, la
 * centrada pone los puntos en el eje, la de bloque los vuelve paneles de color, la de cifras tarjetas numeradas, la
 * institucional tarjetas con filete como el cierre con hallazgos del PPT y la de revista agranda el primero como afirmación; la de índice deja la lista clásica.
 */
export const FORMAS_DE_CLASE: Readonly<Record<ClaseDeApertura, readonly FormaRecorrido[]>> = {
  portada: FORMAS_RECORRIDO,
  separador: FORMAS_RECORRIDO,
  cierre: FORMAS_RECORRIDO,
  texto: ["clasica", "institucional", "centrada", "bloque", "cifras", "revista"],
};

export const formaDe = (r: { forma?: FormaRecorrido }): FormaRecorrido => r.forma ?? FORMA_DE_PARTIDA;

/** Valor de `data-forma` de la lámina: la de partida no lo escribe, como la paleta. */
export const atributoDeForma = (f: FormaRecorrido): FormaRecorrido | undefined => (f === FORMA_DE_PARTIDA ? undefined : f);

/** Una sección del recorrido: el separador que la abre y su titular (vacío si no lo tiene). */
export type SeccionDelRecorrido = { id: string; titular: string };

/** Las secciones del recorrido, en orden: una por separador. */
export function seccionesDelRecorrido(pasos: readonly Paso[]): SeccionDelRecorrido[] {
  return pasos.filter((p) => p.maqueta === "separador").map((p) => ({ id: p.id, titular: p.titular.trim() }));
}
