import { suaveSalida } from "./animacion";

/**
 * Cuando un rótulo de manzana tiene que cambiar de lugar (un marcador que
 * llega o la cámara que acompaña tapan el suyo), se desliza al nuevo en
 * `DURACION_DEL_DESLIZ_MS` con salida suave en lugar de saltar. En la UMP 67
 * a 1440 px "UMP 67, manzana 0180" subía 60 px en un cuadro al llegar el 8 y
 * bajaba 91 px en otro mientras la cámara se movía.
 *
 * El lugar de destino se decide como siempre (`ubicarRotuloRecordado`) y es
 * el que cuenta para lo demás: la tarjeta lo trata como ocupado desde el
 * primer cuadro. Sólo el dibujo recorre el camino. Puras: el tiempo entra
 * como argumento.
 *
 * API:
 * - `deslizar(previo, destino, ahora)`: el desliz en curso (desde dónde y
 *   desde cuándo) o `null` si el rótulo está quieto.
 * - `desplazamientoDibujado(rotulo, ahora)`: dónde se dibuja respecto de su
 *   ancla y si sigue en camino.
 */

export const DURACION_DEL_DESLIZ_MS = 180;

/** Desde dónde (respecto del ancla) y desde cuándo se desliza un rótulo. */
export type Desliz = { dx: number; dy: number; t0: number };

export type LugarDelRotulo = { dx: number; dy: number; desliz?: Desliz | null };

export function desplazamientoDibujado(rotulo: LugarDelRotulo, ahora: number): { dx: number; dy: number; enCamino: boolean } {
  const { desliz } = rotulo;
  if (!desliz) return { dx: rotulo.dx, dy: rotulo.dy, enCamino: false };
  const k = (ahora - desliz.t0) / DURACION_DEL_DESLIZ_MS;
  if (k >= 1) return { dx: rotulo.dx, dy: rotulo.dy, enCamino: false };
  const f = suaveSalida(k);
  return { dx: desliz.dx + (rotulo.dx - desliz.dx) * f, dy: desliz.dy + (rotulo.dy - desliz.dy) * f, enCamino: true };
}

export function deslizar(previo: LugarDelRotulo | null, destino: { dx: number; dy: number }, ahora: number): Desliz | null {
  if (!previo) return null;
  const actual = desplazamientoDibujado(previo, ahora);
  if (previo.dx === destino.dx && previo.dy === destino.dy) return actual.enCamino ? previo.desliz ?? null : null;
  // Cambió el destino: arranca desde donde se está dibujando ahora (también a mitad de otro desliz).
  if (Math.abs(actual.dx - destino.dx) < 0.5 && Math.abs(actual.dy - destino.dy) < 0.5) return null;
  return { dx: actual.dx, dy: actual.dy, t0: ahora };
}
