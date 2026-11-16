import { rescatarFichas } from "../../../../hojasRuta/mapa/lienzo/rotulosRescate";
import { apilarRotulos, seTocanEnPantalla, type CajaEnPantalla } from "../lienzo/separar";

/**
 * Dónde va el rótulo de cada distrito en "Todo el campo": el nombre y su
 * píldora de UMP cerradas ("25 de 25 UMP"). Los rótulos miden lo mismo a
 * cualquier zoom, así que alejar la cámara no los hace caber: sólo encoge el
 * mapa. A 1024 x 600 seis distritos apilados (43 px cada uno) piden unos
 * 240 px y entre la miga y la leyenda quedan unos 215; Chorrillos terminaba
 * bajo la leyenda.
 *
 * Orden de intentos:
 * 1. apilados sobre su distrito, el nombre encima de la píldora, como
 *    siempre, si todos caben enteros en la zona libre;
 * 2. si no, en una línea (nombre y píldora lado a lado, 22 px de alto), cada
 *    uno sobre su distrito si queda libre;
 * 3. el que no cabe sobre su distrito va al lugar libre más cercano, a un
 *    lado, con una guía fina hasta su punto (`rescatarFichas` de Hojas de ruta).
 * Ningún rótulo toca a otro (4 px de aire como mínimo) ni sale de la zona.
 *
 * API:
 * - `ALTO_APILADO`, `ALTO_EN_LINEA`, `SEPARACION_EN_LINEA`: la geometría con
 *   que los dibuja `dibujarRotulosDelCampo`.
 * - `ubicarRotulosDelCampo(rotulos, ancho, zona)`: la caja de cada rótulo, su
 *   forma y, si se apartó de su distrito, la guía.
 */

/** Alto del rótulo apilado: el nombre (13 px) sobre la píldora de 22 px. */
export const ALTO_APILADO = 43;
/** El rótulo apilado va de y − 19 (arriba del nombre) a y + 24 (abajo de la píldora): su centro, y + 2.5. */
export const CENTRO_APILADO = 2.5;
/** Alto del rótulo en una línea: la píldora. */
export const ALTO_EN_LINEA = 22;
/** Entre el nombre y la píldora del rótulo en una línea. */
export const SEPARACION_EN_LINEA = 8;
/** Aire mínimo entre dos rótulos. */
export const AIRE_ENTRE_ROTULOS = 4;
/** Aire entre rótulos apilados, como antes. */
const AIRE_APILADO = 6;
/** Distancia mínima a los bordes laterales del lienzo. */
const MARGEN_LATERAL = 12;

/** Un rótulo en pantalla: el punto de su distrito y los anchos medidos del nombre y de la píldora. */
export type RotuloPorUbicar = { clave: string; x: number; y: number; anchoNombre: number; anchoPildora: number };

export type FormaDeRotulo = "apilado" | "en-linea";

export type RotuloUbicado = {
  clave: string;
  forma: FormaDeRotulo;
  /** La caja que ocupa, esquina superior izquierda. */
  caja: CajaEnPantalla;
  /** Del punto del distrito al borde del rótulo, si se apartó de él. */
  guia: { desde: [number, number]; hasta: [number, number] } | null;
};

function anchoApilado(rotulo: RotuloPorUbicar): number {
  return Math.max(rotulo.anchoNombre, rotulo.anchoPildora);
}

export function anchoEnLinea(rotulo: RotuloPorUbicar): number {
  return rotulo.anchoNombre + SEPARACION_EN_LINEA + rotulo.anchoPildora;
}

function dentro(caja: CajaEnPantalla, ancho: number, zona: { arriba: number; abajo: number }): boolean {
  return caja.x >= MARGEN_LATERAL && caja.x + caja.w <= ancho - MARGEN_LATERAL && caja.y >= zona.arriba && caja.y + caja.h <= zona.abajo;
}

export function ubicarRotulosDelCampo(rotulos: readonly RotuloPorUbicar[], ancho: number, zona: { arriba: number; abajo: number }): RotuloUbicado[] {
  // 1. Apilados, como siempre, si todos caben.
  const centros = apilarRotulos(rotulos.map((r) => ({ x: r.x, y: r.y + CENTRO_APILADO, w: anchoApilado(r), h: ALTO_APILADO })), AIRE_APILADO);
  const apilados = rotulos.map((r, i): RotuloUbicado => {
    const w = anchoApilado(r);
    return { clave: r.clave, forma: "apilado", caja: { x: centros[i].x - w / 2, y: centros[i].y - ALTO_APILADO / 2, w, h: ALTO_APILADO }, guia: null };
  });
  if (apilados.every((r) => dentro(r.caja, ancho, zona))) return apilados;

  // 2. En una línea, sobre su distrito, de arriba abajo, si queda libre.
  const orden = rotulos.map((r, indice) => ({ r, indice })).sort((a, b) => a.r.y - b.r.y || a.r.x - b.r.x);
  const salida: Array<RotuloUbicado | null> = rotulos.map(() => null);
  const puestas: CajaEnPantalla[] = [];
  const faltan: Array<{ r: RotuloPorUbicar; indice: number }> = [];
  for (const item of orden) {
    const w = anchoEnLinea(item.r);
    const caja = { x: item.r.x - w / 2, y: item.r.y - ALTO_EN_LINEA / 2, w, h: ALTO_EN_LINEA };
    if (dentro(caja, ancho, zona) && !puestas.some((otra) => seTocanEnPantalla(caja, otra, AIRE_ENTRE_ROTULOS))) {
      puestas.push(caja);
      salida[item.indice] = { clave: item.r.clave, forma: "en-linea", caja, guia: null };
    } else {
      faltan.push(item);
    }
  }

  // 3. Los demás, al lugar libre más cercano, con su guía.
  const rescatadas = rescatarFichas(
    faltan.map(({ r }) => ({ clave: r.clave, x: r.x, y: r.y, w: anchoEnLinea(r), h: ALTO_EN_LINEA })),
    puestas.map((caja) => ({ x: caja.x + caja.w / 2, y: caja.y + caja.h / 2, w: caja.w, h: caja.h })),
    rotulos.map((r) => ({ x: r.x, y: r.y })),
    ancho,
    zona,
    AIRE_ENTRE_ROTULOS,
    MARGEN_LATERAL,
  );
  const porClave = new Map(rescatadas.map((f) => [f.clave, f]));
  for (const { r, indice } of faltan) {
    const w = anchoEnLinea(r);
    const rescatada = porClave.get(r.clave);
    if (rescatada) {
      salida[indice] = {
        clave: r.clave,
        forma: "en-linea",
        caja: { x: rescatada.x - w / 2, y: rescatada.y - ALTO_EN_LINEA / 2, w, h: ALTO_EN_LINEA },
        guia: { desde: [r.x, r.y], hasta: rescatada.guia },
      };
    } else {
      // Sin lugar libre en toda la zona: sobre su distrito, dentro de la zona.
      const x = Math.max(MARGEN_LATERAL, Math.min(r.x - w / 2, ancho - MARGEN_LATERAL - w));
      const y = Math.max(zona.arriba, Math.min(r.y - ALTO_EN_LINEA / 2, zona.abajo - ALTO_EN_LINEA));
      salida[indice] = { clave: r.clave, forma: "en-linea", caja: { x, y, w, h: ALTO_EN_LINEA }, guia: null };
    }
  }
  return salida.filter((r): r is RotuloUbicado => r != null);
}
