import type { PuntoEnPantalla, ReservaDeBordes } from "./separar";

/**
 * Flechas de borde del lienzo de Monitoreo: dónde va la de un formulario que
 * quedó fuera de la zona libre (fuera del lienzo o bajo la miga, la leyenda o
 * la escala) y cómo se apartan de los marcadores que sí se ven.
 *
 * - La zona libre se achica en el radio del marcador: un formulario cuyo
 *   marcador asoma bajo la leyenda pasa entero a flecha, no queda medio tapado.
 * - Si el formulario tiene un tramo hacia otro que se ve, la flecha va donde
 *   ese tramo cruza el borde de la zona libre (antes iba en la recta desde el
 *   centro y quedaba a 85 px de su línea). Sin tramo, en la recta desde el centro.
 * - Una flecha no se dibuja encima de un marcador visible ni de otra flecha:
 *   se desliza a lo largo de su borde hasta quedar libre. La del elegido lleva
 *   halo y pide más distancia (`minimos`).
 * - La punta no toca la miga ni la leyenda: si asoma a menos de
 *   `AIRE_DE_PUNTA` px de la franja, la flecha retrocede sobre su propia recta
 *   (`retirarPunta`), así sigue sobre el tramo.
 */

/** Separación mínima, en píxeles, entre la punta de una flecha y la miga, la leyenda o el borde. */
export const AIRE_DE_PUNTA = 6;

/** Rectángulo libre de flotantes, en píxeles de pantalla. */
export type CajaLibre = { x0: number; y0: number; x1: number; y1: number };

export type Flecha = { x: number; y: number; angulo: number };

/** La zona libre de la reserva, achicada en `margen` por lado; `null` si no queda sitio. */
export function cajaLibre(ancho: number, alto: number, reserva: ReservaDeBordes, margen = 0): CajaLibre | null {
  const caja = { x0: reserva.lados + margen, y0: reserva.arriba + margen, x1: ancho - reserva.lados - margen, y1: alto - reserva.abajo - margen };
  return caja.x1 > caja.x0 && caja.y1 > caja.y0 ? caja : null;
}

export function dentroDeCaja(caja: CajaLibre, x: number, y: number): boolean {
  return x >= caja.x0 && x <= caja.x1 && y >= caja.y0 && y <= caja.y1;
}

/** Dónde el segmento de A (dentro) a P (fuera) sale de la caja, con el ángulo de A hacia P. `null` si A no está dentro o P sí. */
export function cruceConElBorde(caja: CajaLibre, ax: number, ay: number, px: number, py: number): Flecha | null {
  if (!dentroDeCaja(caja, ax, ay) || dentroDeCaja(caja, px, py)) return null;
  const dx = px - ax;
  const dy = py - ay;
  const salidas: number[] = [];
  if (dx > 0) salidas.push((caja.x1 - ax) / dx);
  if (dx < 0) salidas.push((caja.x0 - ax) / dx);
  if (dy > 0) salidas.push((caja.y1 - ay) / dy);
  if (dy < 0) salidas.push((caja.y0 - ay) / dy);
  const t = Math.min(1, ...salidas);
  return { x: ax + dx * t, y: ay + dy * t, angulo: Math.atan2(dy, dx) };
}

/** En la recta del centro de la caja al punto, sobre su borde. `null` si el punto está dentro. */
export function flechaDesdeElCentro(caja: CajaLibre, px: number, py: number): Flecha | null {
  return cruceConElBorde(caja, (caja.x0 + caja.x1) / 2, (caja.y0 + caja.y1) / 2, px, py);
}

/**
 * La flecha de un formulario fuera de la caja: en el cruce de su tramo con el
 * primer vecino que está dentro (el anterior antes que el siguiente) o, sin
 * vecino visible, en la recta desde el centro. `null` si el formulario se ve.
 */
export function flechaDelFormulario(caja: CajaLibre, punto: PuntoEnPantalla, vecinos: readonly PuntoEnPantalla[] = []): Flecha | null {
  if (dentroDeCaja(caja, punto.px, punto.py)) return null;
  for (const vecino of vecinos) {
    const cruce = cruceConElBorde(caja, vecino.px, vecino.py, punto.px, punto.py);
    if (cruce) return cruce;
  }
  return flechaDesdeElCentro(caja, punto.px, punto.py);
}

/**
 * Aparta cada flecha de los marcadores visibles (`ocupados`, sus centros) y de
 * las flechas ya puestas: si alguno queda a menos de `minimo` px, la flecha se
 * desliza por su borde, de a medio `minimo` y alternando el sentido (lo más
 * cerca primero), sin salir de la caja. Si no hay sitio, queda donde estaba.
 */
export function apartarFlechas(
  flechas: readonly Flecha[],
  ocupados: ReadonlyArray<{ x: number; y: number }>,
  minimo: number,
  caja: CajaLibre,
  /** Distancia propia de cada flecha (la del elegido, con su halo); la mayor de las dos manda. */
  minimos: ReadonlyArray<number | undefined> = [],
): Flecha[] {
  const puestas: Flecha[] = [];
  const minimosPuestos: number[] = [];
  for (const [indice, flecha] of flechas.entries()) {
    const propio = Math.max(minimo, minimos[indice] ?? 0);
    const libre = (x: number, y: number) => ocupados.every((otro) => Math.hypot(otro.x - x, otro.y - y) >= propio)
      && puestas.every((otra, k) => Math.hypot(otra.x - x, otra.y - y) >= Math.max(propio, minimosPuestos[k]));
    minimosPuestos.push(propio);
    if (libre(flecha.x, flecha.y)) {
      puestas.push(flecha);
      continue;
    }
    // El borde en el que está: en uno vertical se desliza en y; en uno horizontal, en x.
    const vertical = Math.min(Math.abs(flecha.x - caja.x0), Math.abs(flecha.x - caja.x1)) <= Math.min(Math.abs(flecha.y - caja.y0), Math.abs(flecha.y - caja.y1));
    const paso = minimo / 2;
    let puesta: Flecha | null = null;
    for (let k = 1; k <= 60 && !puesta; k += 1) {
      for (const sentido of [1, -1]) {
        const x = vertical ? flecha.x : Math.min(caja.x1, Math.max(caja.x0, flecha.x + sentido * k * paso));
        const y = vertical ? Math.min(caja.y1, Math.max(caja.y0, flecha.y + sentido * k * paso)) : flecha.y;
        if (libre(x, y)) {
          puesta = { ...flecha, x, y };
          break;
        }
      }
    }
    puestas.push(puesta ?? flecha);
  }
  return puestas;
}

/** Lleva un punto al interior de la caja (un marcador abierto en espiral que se saldría de la zona libre). */
export function dentroDeLaCaja(caja: CajaLibre, x: number, y: number): { x: number; y: number } {
  return { x: Math.min(caja.x1, Math.max(caja.x0, x)), y: Math.min(caja.y1, Math.max(caja.y0, y)) };
}

/** La punta de una flecha puesta en (x, y): a `largo` px en la dirección de su ángulo. */
export function puntaDeFlecha(flecha: Flecha, largo: number): { x: number; y: number } {
  return { x: flecha.x + Math.cos(flecha.angulo) * largo, y: flecha.y + Math.sin(flecha.angulo) * largo };
}

/**
 * La flecha cuya punta (a `largo` px) sale de `zona` retrocede sobre su recta
 * lo justo para que la punta quede dentro: la flecha sigue apuntando al mismo
 * formulario y sobre el mismo tramo. `zona` es la reserva achicada en
 * `AIRE_DE_PUNTA`; sin salirse, la flecha queda igual.
 */
export function retirarPunta(flecha: Flecha, zona: CajaLibre, largo: number): Flecha {
  const ux = Math.cos(flecha.angulo);
  const uy = Math.sin(flecha.angulo);
  const punta = puntaDeFlecha(flecha, largo);
  let atras = 0;
  if (punta.x > zona.x1 && ux > 0) atras = Math.max(atras, (punta.x - zona.x1) / ux);
  if (punta.x < zona.x0 && ux < 0) atras = Math.max(atras, (punta.x - zona.x0) / ux);
  if (punta.y > zona.y1 && uy > 0) atras = Math.max(atras, (punta.y - zona.y1) / uy);
  if (punta.y < zona.y0 && uy < 0) atras = Math.max(atras, (punta.y - zona.y0) / uy);
  if (atras <= 0) return flecha;
  return { ...flecha, x: flecha.x - ux * atras, y: flecha.y - uy * atras };
}
