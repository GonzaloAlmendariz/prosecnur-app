/**
 * Dónde va el rótulo de una manzana ("UMP 12", "R66.1") en GPS de la jornada y
 * en el mapa del caso de la Bandeja, en píxeles de pantalla. El rótulo prefiere
 * el borde de arriba de su manzana; si ahí lo pisa un marcador, un tramo del
 * camino, la línea al borde o su pastilla, prueba a los lados y luego bajo el
 * borde de abajo. Cada rótulo puesto ocupa su caja para los siguientes.
 */

export type CajaOcupada = { x0: number; y0: number; x1: number; y1: number };

export type RotuloPorColocar = {
  texto: string;
  /** Centro horizontal de la manzana, en pantalla. */
  x: number;
  /** Borde de arriba y de abajo de la manzana, en pantalla. */
  arriba: number;
  abajo: number;
  /** Ancho del texto medido con su fuente. */
  ancho: number;
};

export type RotuloColocado = { texto: string; x: number; y: number; caja: CajaOcupada };

/** Alto de la caja del rótulo (texto de 11 px con su halo). */
export const ALTO_DEL_ROTULO = 16;
const HOLGURA = 3;

function seCruzan(a: CajaOcupada, b: CajaOcupada): boolean {
  return a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;
}

function cajaDe(x: number, y: number, ancho: number): CajaOcupada {
  return { x0: x - ancho / 2 - HOLGURA, y0: y - ALTO_DEL_ROTULO / 2, x1: x + ancho / 2 + HOLGURA, y1: y + ALTO_DEL_ROTULO / 2 };
}

/** La caja de un marcador de radio `r` centrado en (x, y), con su borde. */
export function cajaDeMarcador(x: number, y: number, r = 13): CajaOcupada {
  return { x0: x - r, y0: y - r, x1: x + r, y1: y + r };
}

/** Un segmento de pantalla como cajas pequeñas cada 8 px: basta para que un rótulo no quede cruzado por una línea. */
export function cajasDeSegmento(x0: number, y0: number, x1: number, y1: number, grosor = 3): CajaOcupada[] {
  const largo = Math.hypot(x1 - x0, y1 - y0);
  const pasos = Math.max(1, Math.ceil(largo / 8));
  const cajas: CajaOcupada[] = [];
  for (let i = 0; i <= pasos; i += 1) {
    const x = x0 + ((x1 - x0) * i) / pasos;
    const y = y0 + ((y1 - y0) * i) / pasos;
    cajas.push({ x0: x - grosor, y0: y - grosor, x1: x + grosor, y1: y + grosor });
  }
  return cajas;
}

/**
 * Coloca los rótulos en orden. Candidatos: sobre el borde de arriba, corrido a
 * la izquierda o a la derecha, más arriba, y bajo el borde de abajo. Gana el
 * primero que no pisa nada ocupado y queda dentro de `limites`; si ninguno
 * está libre, el que menos cajas pisa.
 */
export function colocarRotulos(
  rotulos: readonly RotuloPorColocar[],
  ocupadas: readonly CajaOcupada[],
  limites?: CajaOcupada,
): RotuloColocado[] {
  const tomadas = [...ocupadas];
  const colocados: RotuloColocado[] = [];
  for (const rotulo of rotulos) {
    const sobre = rotulo.arriba - 12;
    const bajo = rotulo.abajo + 12;
    const corrimiento = rotulo.ancho / 2 + 16;
    const candidatos: Array<[number, number]> = [
      [rotulo.x, sobre],
      [rotulo.x - corrimiento, sobre],
      [rotulo.x + corrimiento, sobre],
      [rotulo.x, sobre - ALTO_DEL_ROTULO - 2],
      [rotulo.x, bajo],
      [rotulo.x - corrimiento, bajo],
      [rotulo.x + corrimiento, bajo],
    ];
    let mejor: { x: number; y: number; caja: CajaOcupada; choques: number } | null = null;
    for (const [x, y] of candidatos) {
      const caja = cajaDe(x, y, rotulo.ancho);
      const dentro = !limites || (caja.x0 >= limites.x0 && caja.x1 <= limites.x1 && caja.y0 >= limites.y0 && caja.y1 <= limites.y1);
      const choques = tomadas.reduce((n, otra) => n + (seCruzan(caja, otra) ? 1 : 0), 0) + (dentro ? 0 : 1000);
      if (!mejor || choques < mejor.choques) mejor = { x, y, caja, choques };
      if (choques === 0) break;
    }
    if (!mejor) continue;
    tomadas.push(mejor.caja);
    colocados.push({ texto: rotulo.texto, x: mejor.x, y: mejor.y, caja: mejor.caja });
  }
  return colocados;
}

/** Al formato del lienzo (`{ x, y, w, h }`), para declarar la caja con `pincel.ocupar` y que los nombres de calle la esquiven. */
export function aCajaDelLienzo(caja: CajaOcupada): { x: number; y: number; w: number; h: number } {
  return { x: caja.x0, y: caja.y0, w: caja.x1 - caja.x0, h: caja.y1 - caja.y0 };
}
