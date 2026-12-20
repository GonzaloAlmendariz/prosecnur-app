/**
 * Cuánto tarda el público en leer una escena, para la reproducción automática.
 *
 * La lectura en silencio de un adulto ronda las 238 palabras por minuto en texto expositivo (Brysbaert, 2019, revisión
 * de 190 estudios). En una lámina el público además mira el gráfico y oye a quien presenta, así que se cuenta con 3.5
 * palabras por segundo (210 por minuto) y se suman 3 segundos por cada gráfico o mapa a la vista para ubicarse en él.
 * El resultado nunca baja de `DURACION_DE_PARTIDA` (8 s, el de antes) ni pasa de 60 s.
 *
 * Archivo puro y chico: lo usan el armado, la sala y el visor publicado, que está al tope de peso.
 */

import { DURACION_DE_PARTIDA } from "./tecladoDePresentacion";
import type { Escena } from "./tipos";

export const PALABRAS_POR_SEGUNDO = 3.5;
/** Segundos para ubicarse en cada gráfico o mapa que la escena muestra. */
export const SEGUNDOS_POR_GRAFICO = 3;
const MAXIMO = 60;

export type TextoDeEscena = Pick<Escena, "clase" | "titular" | "apoyo" | "puntos" | "elementos" | "encuadre">;

/** Solo una escena de texto o de metodología muestra sus puntos, y como mucho seis (`vista/maquetas/Texto.tsx`). */
export const PUNTOS_A_LA_VISTA = 6;
export const puntosALaVista = (e: Pick<Escena, "clase" | "puntos">): string[] =>
  e.clase === "texto" || e.clase === "metodologia" ? e.puntos.filter((x) => x.trim()).slice(0, PUNTOS_A_LA_VISTA) : [];

/** Palabras de un texto: secuencias separadas por espacios que tienen al menos una letra o cifra. */
export function palabras(texto: string): number {
  return texto.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length;
}

/** Todo el texto que la escena pone en pantalla: titular, apoyo, puntos a la vista, citas, anotaciones y cifras con texto. */
export function textosEnPantalla(e: Pick<Escena, "clase" | "titular" | "apoyo" | "puntos" | "elementos">): string[] {
  const deElementos = e.elementos.flatMap((el) => (el.tipo === "cita" ? [el.texto, el.autor] : el.tipo === "anotacion" || el.tipo === "cifra" ? [el.texto] : []));
  return [e.titular, e.apoyo, ...puntosALaVista(e), ...deElementos].filter((x) => x.trim());
}

export const palabrasEnPantalla = (e: Pick<Escena, "clase" | "titular" | "apoyo" | "puntos" | "elementos">): number => textosEnPantalla(e).reduce((s, x) => s + palabras(x), 0);

/** Segundos que pide leer la escena, sin el mínimo de partida. */
export function segundosDeLectura(e: TextoDeEscena): number {
  const graficos = new Set(e.encuadre.bloques.map((b) => b.bloque)).size;
  return Math.ceil(palabrasEnPantalla(e) / PALABRAS_POR_SEGUNDO) + graficos * SEGUNDOS_POR_GRAFICO;
}

/** Segundos de una escena sin duración propia en la reproducción automática: los de su lectura, de 8 a 60. */
export function segundosDePartida(e: TextoDeEscena): number {
  return Math.min(MAXIMO, Math.max(DURACION_DE_PARTIDA, segundosDeLectura(e)));
}
