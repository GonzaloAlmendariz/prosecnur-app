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

/** Medidas en px de la franja de un público y del rótulo de un punto, tomadas del dibujo. */
export type MedidasDelRotulo = {
  /** Ancho y alto de la franja: los puntos van de 0 a `ancho` y su altura sale de `dy` sobre `alto`. */
  ancho: number;
  alto: number;
  /** Diámetro del punto. */
  punto: number;
  /** Ancho de la pregunta entera, de la cifra con sus dos puntos y del relleno horizontal del rótulo. */
  pregunta: number;
  cifra: number;
  relleno: number;
  /** Alto del rótulo. */
  altoRotulo: number;
};

export type LadoDelRotulo = "izquierda" | "derecha" | "arriba" | "abajo";

/** Dónde va el rótulo: su esquina de arriba a la izquierda respecto del centro del punto, su ancho y si cabe la pregunta. */
export type UbicacionDelRotulo = { lado: LadoDelRotulo; x: number; y: number; ancho: number; entera: boolean };

/** Lo que el punto ocupa de alto en la franja: `.tb-panorama-punto`, `top: calc(50% + dy * 62%)`. */
const ALTURA_DEL_DESPLAZAMIENTO = 0.62;
/** Separación entre el punto y su rótulo, y aire alrededor de otro punto. */
const SEPARACION = 6;
const AIRE = 2;
/** Lo mínimo que se deja de la pregunta cuando se acorta (unas letras y sus puntos suspensivos). */
const PREGUNTA_MINIMA = 40;

/**
 * Dónde va el rótulo de un punto (`.tb-panorama-punto-rot`) con las medidas reales de la franja: nunca pasa su borde, la
 * cifra va siempre entera y no tapa otro punto. Cada lugar (a un lado, encima o debajo) tiene el ancho libre entre los
 * puntos que quedan a su altura y el borde. Gana, en orden: la pregunta entera hacia el lado libre (`rotuloDelPunto`, sin
 * cruzar la mediana), entera encima o debajo, entera cruzando la mediana y, al final, la que deja ver más de la pregunta.
 * Encima o debajo fuera de la franja pisa la fila vecina o el eje: solo si no queda otro lugar. Geometría del dibujo.
 */
export function ubicarRotulo(i: number, puntos: readonly { valor: number; dy: number }[], mediana: number | null, m: MedidasDelRotulo): UbicacionDelRotulo {
  const W = Math.max(0, m.ancho);
  const H = Math.max(0, m.alto);
  const r = m.punto / 2;
  const h = m.altoRotulo;
  const centro = (p: { valor: number; dy: number }) => ({ cx: (Math.max(0, Math.min(100, p.valor)) / 100) * W, cy: H * (0.5 + p.dy * ALTURA_DEL_DESPLAZAMIENTO) });
  const yo = centro(puntos[i] ?? { valor: 0, dy: 0 });
  const otros = puntos.filter((_, j) => j !== i).map(centro);
  const completo = m.pregunta + m.cifra + m.relleno;
  const minimo = Math.min(completo, m.cifra + m.relleno + Math.min(m.pregunta, PREGUNTA_MINIMA));
  const xMediana = mediana === null ? null : (Math.max(0, Math.min(100, mediana)) / 100) * W;
  const preferido = rotuloDelPunto("", puntos[i]?.valor ?? 0, mediana).lado;
  const lados: ("izquierda" | "derecha")[] = preferido === "derecha" ? ["derecha", "izquierda"] : ["izquierda", "derecha"];
  const verticales: ("arriba" | "abajo")[] = yo.cy > H / 2 ? ["arriba", "abajo"] : ["abajo", "arriba"];
  // Lo que se ve de la pregunta: entera vale 0; acortada, más castigo cuanto menos se ve.
  const acortada = (ancho: number) => (ancho >= completo ? 0 : 4 + 4 * (1 - Math.max(0, ancho - m.cifra - m.relleno) / Math.max(1, m.pregunta)));
  /** Los tramos de x que ocupan los otros puntos a la altura `[arr, arr + h]` y, si se pide, la mediana. */
  const ocupado = (arr: number, conMediana: boolean): [number, number][] => [
    ...otros.filter((o) => o.cy + r + AIRE > arr && o.cy - r - AIRE < arr + h).map((o): [number, number] => [o.cx - r - AIRE, o.cx + r + AIRE]),
    ...(conMediana && xMediana !== null ? [[xMediana - AIRE, xMediana + AIRE] as [number, number]] : []),
  ];

  type Caja = { lado: LadoDelRotulo; izq: number; arr: number; ancho: number; castigo: number };
  const candidatos: Caja[] = [];
  for (const conMediana of [true, false]) {
    for (const lado of lados) {
      // A un lado: desde el punto hasta el primer obstáculo de ese lado o el borde.
      const arr = yo.cy - h / 2;
      const desde = lado === "derecha" ? yo.cx + r + SEPARACION : yo.cx - r - SEPARACION;
      const tramos = ocupado(arr, conMediana);
      const hasta = lado === "derecha" ? Math.min(W, ...tramos.filter(([a, b]) => b > desde).map(([a]) => a)) : Math.max(0, ...tramos.filter(([a]) => a < desde).map(([, b]) => b));
      const ancho = Math.min(completo, lado === "derecha" ? hasta - desde : desde - hasta);
      if (ancho >= minimo) candidatos.push({ lado, izq: lado === "derecha" ? desde : desde - ancho, arr, ancho, castigo: acortada(ancho) + (conMediana ? 0 : 3) });
    }
  }
  for (const lado of verticales) {
    // Encima o debajo: el tramo libre a esa altura que contiene el punto, con el rótulo centrado en él.
    const arr = lado === "arriba" ? yo.cy - r - SEPARACION - h : yo.cy + r + SEPARACION;
    const tramos = ocupado(arr, false);
    if (tramos.some(([a, b]) => a < yo.cx && b > yo.cx)) continue;
    const lo = Math.max(0, ...tramos.filter(([, b]) => b <= yo.cx).map(([, b]) => b));
    const hi = Math.min(W, ...tramos.filter(([a]) => a >= yo.cx).map(([a]) => a));
    const ancho = Math.min(completo, hi - lo);
    if (ancho < minimo) continue;
    const fuera = arr < 0 || arr + h > H ? 30 : 0;
    candidatos.push({ lado, izq: Math.max(lo, Math.min(hi - ancho, yo.cx - ancho / 2)), arr, ancho, castigo: 2 + acortada(ancho) + fuera });
  }

  const tapa = (c: Caja) =>
    otros.filter((o) => o.cx + r + AIRE > c.izq && o.cx - r - AIRE < c.izq + c.ancho && o.cy + r + AIRE > c.arr && o.cy - r - AIRE < c.arr + h).length;
  let mejor: Caja | null = null;
  let puntaje = Number.POSITIVE_INFINITY;
  for (const c of candidatos) {
    const p = tapa(c) * 100 + c.castigo;
    if (p < puntaje) {
      mejor = c;
      puntaje = p;
    }
  }
  // Sin lugar libre (una franja más angosta que la cifra): encima, a lo ancho de la franja.
  const elegido = mejor ?? { lado: verticales[0], izq: 0, arr: yo.cy - r - SEPARACION - h, ancho: W, castigo: 0 };
  return { lado: elegido.lado, x: unDecimal(elegido.izq - yo.cx), y: unDecimal(elegido.arr - yo.cy), ancho: Math.floor(elegido.ancho), entera: elegido.ancho >= completo };
}

/** "3 de 12": las preguntas bajo la referencia sobre las que tienen valor. */
export const textoDeBajo = (bajo: number | null, preguntas: number): string | null => (bajo === null || preguntas === 0 ? null : `${bajo} de ${preguntas}`);

/** La nota de las preguntas que no van en ninguna columna. */
export function notaDeIntermedias(k: number): string | null {
  if (k <= 0) return null;
  return k === 1 ? "La pregunta intermedia no se muestra." : `Las ${k} preguntas intermedias no se muestran.`;
}
