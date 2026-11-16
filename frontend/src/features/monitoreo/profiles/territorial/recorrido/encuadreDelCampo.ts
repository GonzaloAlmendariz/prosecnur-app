import { aPantalla, encuadre, type Caja, type Tamano } from "../../../../hojasRuta/mapa/lienzo/camara";
import { apilarRotulos } from "../lienzo/separar";

/**
 * El encuadre de "Todo el campo" con los rótulos de distrito enteros dentro
 * de la zona libre. La caja de los contornos no basta: cada distrito lleva su
 * nombre y su píldora ("24 de 25 UMP"), de 43 px de alto, y los vecinos se
 * apilan hacia abajo para no pisarse. A 1024 x 600, tras "Encuadrar", la
 * leyenda tapaba la píldora de San Juan de Miraflores y el nombre de
 * Chorrillos, y la píldora de Chorrillos quedaba bajo el borde del lienzo.
 *
 * API:
 * - `ALTO_DE_ROTULO_DE_DISTRITO`, `CENTRO_DEL_BLOQUE`: la geometría del bloque
 *   (nombre sobre la píldora), la misma con que lo dibuja `dibujarRotulosDelCampo`.
 * - `bloquesDelCampo(rotulos, camara, tamano)`: dónde quedan los bloques en
 *   pantalla, ya apilados.
 * - `cajaDelCampoConRotulos({ caja, rotulos, tamano, pad, franjas })`: la caja
 *   de los contornos ampliada lo justo para que todos los bloques queden
 *   dentro, bajo la miga y sobre la leyenda medida. Si ya caben, la misma caja.
 */

/** Alto del bloque de un distrito: el nombre (13 px) sobre la cápsula de 22 px. */
export const ALTO_DE_ROTULO_DE_DISTRITO = 43;
/** El bloque va de y − 19 (arriba del nombre) a y + 24 (abajo de la cápsula): su centro, y + 2.5. */
export const CENTRO_DEL_BLOQUE = 2.5;
/** Aire entre bloques apilados. */
export const AIRE_ENTRE_BLOQUES = 6;
/** Distancia mínima de un bloque a los bordes laterales del lienzo. */
const MARGEN_LATERAL = 12;
/** Lo más que se aleja la cámara para que entren los rótulos: la mitad de la escala de los contornos. */
const ALEJAMIENTO_MAXIMO = 0.5;

/** Un rótulo de distrito: su punto en el mundo y el ancho de su bloque en pantalla. */
export type RotuloParaEncuadre = { x: number; y: number; w: number };

export type BloqueEnPantalla = { x: number; y: number; w: number; h: number };

/** Los bloques en pantalla con esa cámara, apilados como en el dibujo: `x`, `y` es la esquina superior izquierda. */
export function bloquesDelCampo(rotulos: readonly RotuloParaEncuadre[], camara: { x: number; y: number; s: number }, tamano: Tamano): BloqueEnPantalla[] {
  const enPantalla = rotulos.map((rotulo) => {
    const [x, y] = aPantalla(camara, tamano, rotulo.x, rotulo.y);
    return { x, y: y + CENTRO_DEL_BLOQUE, w: rotulo.w, h: ALTO_DE_ROTULO_DE_DISTRITO };
  });
  return apilarRotulos(enPantalla, AIRE_ENTRE_BLOQUES).map((centro, indice) => ({
    x: centro.x - enPantalla[indice].w / 2,
    y: centro.y - ALTO_DE_ROTULO_DE_DISTRITO / 2,
    w: enPantalla[indice].w,
    h: ALTO_DE_ROTULO_DE_DISTRITO,
  }));
}

export function cajaDelCampoConRotulos({
  caja,
  rotulos,
  tamano,
  pad,
  franjas,
}: {
  caja: Caja;
  rotulos: readonly RotuloParaEncuadre[];
  tamano: Tamano;
  pad: number;
  franjas: { arriba: number; abajo: number };
}): Caja {
  if (!rotulos.length || !tamano.w || !tamano.h) return caja;
  const escalaInicial = encuadre(caja, tamano, pad, 0, franjas).s;
  let actual: [number, number, number, number] = [caja[0], caja[1], caja[2], caja[3]];
  for (let vuelta = 0; vuelta < 30; vuelta += 1) {
    const camara = encuadre(actual, tamano, pad, 0, franjas);
    if (camara.s < escalaInicial * ALEJAMIENTO_MAXIMO) break;
    const bloques = bloquesDelCampo(rotulos, camara, tamano);
    const arriba = Math.max(0, franjas.arriba - Math.min(...bloques.map((b) => b.y)));
    const abajo = Math.max(0, Math.max(...bloques.map((b) => b.y + b.h)) - (tamano.h - franjas.abajo));
    const izquierda = Math.max(0, MARGEN_LATERAL - Math.min(...bloques.map((b) => b.x)));
    const derecha = Math.max(0, Math.max(...bloques.map((b) => b.x + b.w)) - (tamano.w - MARGEN_LATERAL));
    if (!arriba && !abajo && !izquierda && !derecha) break;
    // Ampliar un lado aleja la cámara y corre el centro a la vez: de a lo que falta, en vueltas, para no pasarse.
    const metros = (px: number) => (px + 0.5) / camara.s;
    actual = [
      actual[0] - (izquierda ? metros(izquierda) : 0),
      actual[1] - (arriba ? metros(arriba) : 0),
      actual[2] + (derecha ? metros(derecha) : 0),
      actual[3] + (abajo ? metros(abajo) : 0),
    ];
  }
  return actual;
}
