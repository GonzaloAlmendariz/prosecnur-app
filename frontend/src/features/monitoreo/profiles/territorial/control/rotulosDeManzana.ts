/**
 * Dónde va el rótulo de una manzana ("UMP 12", "R66.1") en GPS de la jornada y
 * en el mapa del caso de la Bandeja, en píxeles de pantalla. El rótulo prefiere
 * el borde de arriba de su manzana; si ahí lo pisa un marcador, un tramo del
 * camino, la línea al borde o su pastilla, prueba a los lados y luego bajo el
 * borde de abajo. Cada rótulo puesto ocupa su caja para los siguientes.
 */

export type CajaOcupada = {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  /**
   * Cuánto cuesta pisarla (1 si no se dice). Un marcador o la cifra de la línea pesan mucho más que un tramo de
   * camino: el rótulo lleva halo y una línea que pasa por debajo se sigue leyendo; un número tapado, no.
   */
  peso?: number;
};

/** Lo que cuesta tapar un marcador o una cifra: más que cruzar cualquier camino entero. */
export const PESO_DE_LO_QUE_SE_LEE = 100;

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
  return { x0: x - r, y0: y - r, x1: x + r, y1: y + r, peso: PESO_DE_LO_QUE_SE_LEE };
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
 * la izquierda o a la derecha, más arriba, bajo el borde de abajo y, si todo eso
 * está tomado, más lejos a los lados. Gana el primero que no pisa nada ocupado y
 * queda dentro de `limites`; si ninguno está libre, el que menos pesa lo que
 * pisa: cruzar un camino antes que tapar un marcador (1024 px, R66.1 bajo el 5).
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
      [rotulo.x - 2 * corrimiento, sobre],
      [rotulo.x + 2 * corrimiento, sobre],
      [rotulo.x - 2 * corrimiento, bajo],
      [rotulo.x + 2 * corrimiento, bajo],
      [rotulo.x, bajo + ALTO_DEL_ROTULO + 2],
    ];
    let mejor: { x: number; y: number; caja: CajaOcupada; choques: number } | null = null;
    for (const [x, y] of candidatos) {
      const caja = cajaDe(x, y, rotulo.ancho);
      const dentro = !limites || (caja.x0 >= limites.x0 && caja.x1 <= limites.x1 && caja.y0 >= limites.y0 && caja.y1 <= limites.y1);
      const choques = tomadas.reduce((n, otra) => n + (seCruzan(caja, otra) ? otra.peso ?? 1 : 0), 0) + (dentro ? 0 : 100_000);
      if (!mejor || choques < mejor.choques) mejor = { x, y, caja, choques };
      if (choques === 0) break;
    }
    if (!mejor) continue;
    tomadas.push({ ...mejor.caja, peso: PESO_DE_LO_QUE_SE_LEE });
    colocados.push({ texto: rotulo.texto, x: mejor.x, y: mejor.y, caja: mejor.caja });
  }
  return colocados;
}

/** Al formato del lienzo (`{ x, y, w, h }`), para declarar la caja con `pincel.ocupar` y que los nombres de calle la esquiven. */
export function aCajaDelLienzo(caja: CajaOcupada): { x: number; y: number; w: number; h: number } {
  return { x: caja.x0, y: caja.y0, w: caja.x1 - caja.x0, h: caja.y1 - caja.y0 };
}

/**
 * Dónde va la cifra de la línea al borde ("8.3 km"): sobre la línea, en el primer punto libre de marcadores, rótulos
 * y franjas, probando desde el medio del tramo visible (`t0`–`t1`) hacia los dos extremos de a `paso` px. Si ningún
 * punto queda libre, el que menos pesa lo que pisa, y salir de `limites` pesa más que todo. `null` si el tramo no mide.
 * A 1440 la cifra quedaba al medio exacto, bajo el marcador 6 ("8.□ km").
 */
export function lugarSobreLaLinea({
  x0,
  y0,
  x1,
  y1,
  t0 = 0,
  t1 = 1,
  ancho,
  alto,
  ocupadas,
  limites,
  paso = 6,
}: {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
  t0?: number;
  t1?: number;
  /** Ancho y alto de la pastilla. */
  ancho: number;
  alto: number;
  ocupadas: readonly CajaOcupada[];
  limites?: CajaOcupada;
  paso?: number;
}): { x: number; y: number; caja: CajaOcupada } | null {
  const largo = Math.hypot(x1 - x0, y1 - y0) * Math.max(0, t1 - t0);
  if (largo <= 0) return null;
  const medio = (t0 + t1) / 2;
  const dt = paso / Math.hypot(x1 - x0, y1 - y0);
  const pasos = Math.floor((t1 - t0) / 2 / dt);
  let mejor: { x: number; y: number; caja: CajaOcupada; choques: number } | null = null;
  for (let i = 0; i <= 2 * pasos; i += 1) {
    // 0, +1, −1, +2, −2…: del medio hacia los extremos.
    const k = i % 2 === 1 ? (i + 1) / 2 : -i / 2;
    const t = medio + k * dt;
    if (t < t0 || t > t1) continue;
    const x = x0 + (x1 - x0) * t;
    const y = y0 + (y1 - y0) * t;
    const caja = { x0: x - ancho / 2, y0: y - alto / 2, x1: x + ancho / 2, y1: y + alto / 2 };
    const fuera = Boolean(limites && (caja.x0 < limites.x0 || caja.x1 > limites.x1 || caja.y0 < limites.y0 || caja.y1 > limites.y1));
    const choques = ocupadas.reduce((n, otra) => n + (seCruzan(caja, otra) ? otra.peso ?? 1 : 0), 0) + (fuera ? 100_000 : 0);
    if (!mejor || choques < mejor.choques) mejor = { x, y, caja, choques };
    if (choques === 0) break;
  }
  return mejor ? { x: mejor.x, y: mejor.y, caja: { ...mejor.caja, peso: PESO_DE_LO_QUE_SE_LEE } } : null;
}
