/**
 * Lo que dibujan Panorama de públicos y Fortalezas y alertas (diseño de gráficos de resumen; motor
 * `dashboard_tablero_panorama.R` y `dashboard_tablero_fortalezas.R`), armado desde lo que publica el motor:
 *
 * - Panorama: un punto por pregunta con su valor (de 0 a 100), la mediana, la referencia y cuántas quedan bajo ella.
 * - Fortalezas: las preguntas de cada columna en el orden del motor (las altas de mayor a menor, las bajas de menor a
 *   mayor) y cuántas quedan en medio.
 *
 * Aquí no se calcula ninguna cifra: la mediana, el conteo y las columnas son del motor. El desplazamiento vertical de
 * los puntos del panorama es geometría (como `.panorama_desplazamientos` de Gráficos): sale del orden de los valores
 * y de la razón áurea, así que el mismo resultado se dibuja igual.
 *
 * Archivo puro: lo prueba `resumen.test.tsx`.
 */

import { ESPACIO_PORCENTAJE, formatoDecimal } from "../../modelo/formato";
import type { MinimoCasos, PuntoDeIndicador, Resultado } from "../../modelo/tipos";

export type PuntoParaDibujar = PuntoDeIndicador & {
  /** Base menor que el mínimo del tablero: va con trama. */
  chica: boolean;
  /** Desplazamiento vertical en fracción del alto de la franja, de -0.5 a 0.5. */
  dy: number;
};

/** Una fila del panorama: un público con sus puntos, su mediana y su conteo, todos del motor. */
export type FilaDelPanorama = {
  clave: string;
  /** El nombre del público; `null` con un público sin rótulo (la base del bloque). */
  publico: string | null;
  puntos: PuntoParaDibujar[];
  mediana: number | null;
  bajo: number | null;
  preguntas: number;
  bases: number[];
};

export type PanoramaParaDibujar = {
  /** Una por público: con bases comparadas, una por base en el orden del motor; si no, la de la base del bloque. */
  filas: FilaDelPanorama[];
  puntos: PuntoParaDibujar[];
  referencia: number;
  mediana: number | null;
  bajo: number | null;
  preguntas: number;
  /** El nombre del indicador ("De acuerdo"). */
  indicador: string | null;
  bases: number[];
};

export type FortalezasParaDibujar = {
  altas: PuntoParaDibujar[];
  bajas: PuntoParaDibujar[];
  intermedias: number;
  indicador: string | null;
  bases: number[];
};

const AUREA = 0.6180339887;

/** Desplazamientos de los puntos con valor, por el orden de sus valores (empate: el orden de la consulta). */
function desplazamientos(puntos: readonly PuntoDeIndicador[]): number[] {
  const conValor = puntos.map((p, i) => ({ v: p.valor, i })).filter((x): x is { v: number; i: number } => x.v !== null);
  const orden = [...conValor].sort((a, b) => a.v - b.v || a.i - b.i);
  const dy = puntos.map(() => 0);
  orden.forEach((x, rango) => {
    dy[x.i] = (((rango + 1) * AUREA) % 1) - 0.5;
  });
  return dy;
}

const conDibujo = (puntos: readonly PuntoDeIndicador[], minimo: Pick<MinimoCasos, "insuficiente">): PuntoParaDibujar[] => {
  const dy = desplazamientos(puntos);
  return puntos.map((p, i) => ({ ...p, chica: p.estado === "grupo_chico" || (p.base !== null && p.base > 0 && p.base < minimo.insuficiente), dy: dy[i] ?? 0 }));
};

const basesDe = (puntos: readonly PuntoDeIndicador[]): number[] => puntos.flatMap((p) => (p.base !== null ? [p.base] : []));

/** `null` si el resultado no trae panorama (un paquete anterior al motor). */
export function armarPanorama(r: Resultado, minimo: Pick<MinimoCasos, "insuficiente">, publico: string | null = null): PanoramaParaDibujar | null {
  const p = r.panorama;
  if (!p) return null;
  const filas: FilaDelPanorama[] = p.publicos
    ? p.publicos.map((x) => ({ clave: x.base_datos, publico: x.rotulo_base, puntos: conDibujo(x.puntos, minimo), mediana: x.mediana, bajo: x.bajo, preguntas: x.preguntas, bases: basesDe(x.puntos) }))
    : [{ clave: "publico", publico, puntos: conDibujo(p.puntos, minimo), mediana: p.mediana, bajo: p.bajo, preguntas: p.preguntas, bases: basesDe(p.puntos) }];
  const primera = filas[0];
  return {
    filas,
    puntos: primera?.puntos ?? [],
    referencia: p.referencia,
    mediana: primera?.mediana ?? null,
    bajo: primera?.bajo ?? null,
    preguntas: filas.reduce((a, f) => a + f.preguntas, 0),
    indicador: p.indicador?.etiqueta ?? null,
    bases: filas.flatMap((f) => f.bases),
  };
}

/** `null` si el resultado no trae las columnas (un paquete anterior al motor). */
export function armarFortalezas(r: Resultado, minimo: Pick<MinimoCasos, "insuficiente">): FortalezasParaDibujar | null {
  const x = r.extremos;
  if (!x) return null;
  const puntos = conDibujo(x.puntos, minimo);
  const de = (claves: readonly string[]) => claves.flatMap((k) => puntos.filter((p) => p.clave === k && p.valor !== null));
  return { altas: de(x.altas), bajas: de(x.bajas), intermedias: x.intermedias, indicador: x.indicador?.etiqueta ?? null, bases: basesDe(x.puntos) };
}

/** Un porcentaje del indicador (de 0 a 100, ya redondeado por el motor), escrito. */
export const textoDeIndicador = (v: number | null): string | null => (v === null ? null : `${formatoDecimal(v, 1)}${ESPACIO_PORCENTAJE}%`);

/** La referencia escrita sin decimales de más: 60 da "60 %". */
export const textoDeReferencia = (v: number): string => `${Number.isInteger(v) ? String(v) : formatoDecimal(v, 1)}${ESPACIO_PORCENTAJE}%`;

/** El rótulo de un punto del panorama al señalarlo, y hacia dónde se abre. */
export type RotuloDelPunto = {
  /** La pregunta sin su punto final: la cifra va después de los dos puntos. Es lo que se acorta si no cabe. */
  pregunta: string;
  /** La cifra escrita, que se ve siempre. */
  cifra: string;
  lado: "izquierda" | "derecha";
  /** Espacio libre de ese lado, en porcentaje del ancho de la franja: hasta el borde o, si la mediana está de ese lado, hasta ella. */
  espacio: number;
};

const unDecimal = (x: number): number => Math.round(x * 10) / 10;

/**
 * El rótulo de un punto (`.tb-panorama-punto-rot`): se abre hacia el lado libre, el de más espacio sin cruzar la mediana
 * de su fila. Con el mismo espacio a los dos lados, el que no tiene la mediana. Geometría del dibujo, no una cifra.
 */
export function rotuloDelPunto(etiqueta: string, valor: number, mediana: number | null): RotuloDelPunto {
  const v = Math.max(0, Math.min(100, valor));
  const medianaIzq = mediana !== null && mediana < v;
  const medianaDer = mediana !== null && mediana > v;
  const izquierda = medianaIzq && mediana !== null ? v - mediana : v;
  const derecha = medianaDer && mediana !== null ? mediana - v : 100 - v;
  const lado = izquierda === derecha ? (medianaIzq ? "derecha" : "izquierda") : izquierda > derecha ? "izquierda" : "derecha";
  return {
    pregunta: etiqueta.trim().replace(/[\s.:;,]+$/, ""),
    cifra: textoDeIndicador(valor) ?? "",
    lado,
    espacio: unDecimal(lado === "izquierda" ? izquierda : derecha),
  };
}

/** "3 de 12": las preguntas bajo la referencia sobre las que tienen valor. */
export const textoDeBajo = (bajo: number | null, preguntas: number): string | null => (bajo === null || preguntas === 0 ? null : `${bajo} de ${preguntas}`);

/** La nota de las preguntas que no van en ninguna columna. */
export function notaDeIntermedias(k: number): string | null {
  if (k <= 0) return null;
  return k === 1 ? "La pregunta intermedia no se muestra." : `Las ${k} preguntas intermedias no se muestran.`;
}
