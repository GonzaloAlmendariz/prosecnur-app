/**
 * Geometría de pantalla del lienzo de Monitoreo: marcadores que se pisan,
 * zona de clic y flechas al borde. Todo en píxeles de pantalla, porque el
 * marcador mide lo mismo a cualquier zoom (≈ 24 px) y su zona de clic también.
 *
 * La zona de clic se resuelve aquí, ANTES que la manzana de abajo: en el mapa
 * anterior el clic sobre un número caía a veces en la manzana y no respondía.
 */

export type PuntoEnPantalla = { px: number; py: number };
export type PuntoSeparado<T extends PuntoEnPantalla> = T & { sx: number; sy: number };

/** Radio de la zona de clic de un marcador, en píxeles de pantalla. */
export const RADIO_DE_CLIC = 18;

/**
 * Los puntos que caen a menos de `minimo` px de uno ya puesto se abren en
 * espiral alrededor de su lugar real; quien dibuja traza una línea de vuelta.
 * El orden importa: el primero queda en su sitio.
 */
export function separarEnEspiral<T extends PuntoEnPantalla>(puntos: readonly T[], minimo = 22): PuntoSeparado<T>[] {
  const puestos: PuntoSeparado<T>[] = [];
  for (const punto of puntos) {
    const nuevo: PuntoSeparado<T> = { ...punto, sx: punto.px, sy: punto.py };
    let paso = 0;
    while (paso < 40 && puestos.some((otro) => Math.hypot(otro.sx - nuevo.sx, otro.sy - nuevo.sy) < minimo)) {
      paso += 1;
      const angulo = paso * 2.4;
      const radio = minimo * 0.75 * Math.sqrt(paso);
      nuevo.sx = punto.px + Math.cos(angulo) * radio;
      nuevo.sy = punto.py + Math.sin(angulo) * radio;
    }
    puestos.push(nuevo);
  }
  return puestos;
}

export type ObjetivoDeClic = { clave: string; x: number; y: number; r: number };

/**
 * El objetivo más cercano al puntero dentro de su radio, o `null`. Ante dos a
 * la misma distancia gana el último registrado, que es el que se dibujó encima.
 */
export function objetivoEn<T extends ObjetivoDeClic>(objetivos: readonly T[], x: number, y: number): T | null {
  let mejor: T | null = null;
  let distancia = Infinity;
  for (const objetivo of objetivos) {
    const d = Math.hypot(objetivo.x - x, objetivo.y - y);
    if (d <= objetivo.r && d <= distancia) {
      mejor = objetivo;
      distancia = d;
    }
  }
  return mejor;
}

/** Franjas del lienzo que tapan los flotantes (miga y controles arriba; leyenda, escala y zoom abajo). */
export type ReservaDeBordes = { arriba: number; abajo: number; lados: number };

export const RESERVA_DE_BORDES: ReservaDeBordes = { arriba: 60, abajo: 70, lados: 24 };

/**
 * Dónde va la flecha de un punto que quedó fuera de la vista: sobre el
 * rectángulo libre de flotantes, en la recta que va del centro al punto.
 * `null` si el punto se ve.
 */
export function flechaAlBorde(
  px: number,
  py: number,
  ancho: number,
  alto: number,
  reserva: ReservaDeBordes = RESERVA_DE_BORDES,
): { x: number; y: number; angulo: number } | null {
  const x0 = reserva.lados;
  const x1 = ancho - reserva.lados;
  const y0 = reserva.arriba;
  const y1 = alto - reserva.abajo;
  if (x1 <= x0 || y1 <= y0) return null;
  if (px >= 0 && px <= ancho && py >= 0 && py <= alto) return null;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return null;
  const kx = dx === 0 ? Infinity : (dx > 0 ? x1 - cx : x0 - cx) / dx;
  const ky = dy === 0 ? Infinity : (dy > 0 ? y1 - cy : y0 - cy) / dy;
  const k = Math.min(kx, ky);
  return { x: cx + dx * k, y: cy + dy * k, angulo: Math.atan2(dy, dx) };
}

/**
 * La reserva de bordes con la franja de abajo MEDIDA: `libreAbajo` es hasta
 * dónde llega el mapa sin la leyenda, la escala ni el zoom encima (lo da el
 * lienzo en `util.libreAbajo`). Sin medida, la reserva fija.
 */
export function reservaMedida(alto: number, libreAbajo: number | undefined, base: ReservaDeBordes = RESERVA_DE_BORDES): ReservaDeBordes {
  if (libreAbajo == null || !Number.isFinite(libreAbajo) || libreAbajo <= 0 || libreAbajo > alto) return base;
  return { ...base, abajo: Math.max(12, alto - libreAbajo) };
}

/**
 * Como `flechaAlBorde`, pero un punto que cae bajo la miga, la leyenda o el
 * zoom también cuenta como fuera de la vista: se ve como flecha en la franja
 * libre en vez de quedar tapado por un flotante.
 */
export function flechaFueraDeLoLibre(
  px: number,
  py: number,
  ancho: number,
  alto: number,
  reserva: ReservaDeBordes = RESERVA_DE_BORDES,
): { x: number; y: number; angulo: number } | null {
  const x0 = reserva.lados;
  const x1 = ancho - reserva.lados;
  const y0 = reserva.arriba;
  const y1 = alto - reserva.abajo;
  if (x1 <= x0 || y1 <= y0) return null;
  if (px >= 0 && px <= ancho && py >= y0 && py <= y1) return null;
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  const dx = px - cx;
  const dy = py - cy;
  if (dx === 0 && dy === 0) return null;
  const kx = dx === 0 ? Infinity : (dx > 0 ? x1 - cx : x0 - cx) / dx;
  const ky = dy === 0 ? Infinity : (dy > 0 ? y1 - cy : y0 - cy) / dy;
  const k = Math.min(kx, ky, 1);
  return { x: cx + dx * k, y: cy + dy * k, angulo: Math.atan2(dy, dx) };
}
