import type { HojasRutaBlockMapFeature } from "../../../../../api/hojasRuta";
import { proyectarLonLat, type Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { cajaDe, centroDe, type Pieza } from "../../../../hojasRuta/mapa/lienzo/piezas";

/**
 * Del GeoJSON en lon/lat de la cartografía de Hojas de ruta al mundo del
 * lienzo (metros, con la proyección de `camara.ts`, la misma que usa el
 * backend para la geometría de calles). Todo lo que se dibuja sobre el lienzo
 * de Monitoreo pasa por aquí.
 */

export type PiezaProyectada = Pieza & { centro: [number, number] };

function anillosDePoligono(coordenadas: unknown): number[][] {
  if (!Array.isArray(coordenadas)) return [];
  return coordenadas
    .map((anillo) => (Array.isArray(anillo)
      ? anillo.flatMap((punto) => (Array.isArray(punto) && punto.length >= 2 && Number.isFinite(Number(punto[0])) && Number.isFinite(Number(punto[1]))
        ? proyectarLonLat(Number(punto[0]), Number(punto[1]))
        : []))
      : []))
    .filter((anillo) => anillo.length >= 6);
}

/** Los anillos proyectados de una manzana; `null` sin geometría. */
export function piezaDeManzana(feature: HojasRutaBlockMapFeature): PiezaProyectada | null {
  const geometria = feature.geometry;
  if (!geometria) return null;
  const anillos = geometria.type === "Polygon"
    ? anillosDePoligono(geometria.coordinates)
    : (Array.isArray(geometria.coordinates) ? geometria.coordinates : []).flatMap((poligono) => anillosDePoligono(poligono));
  if (!anillos.length) return null;
  return { anillos, caja: cajaDe(anillos), centro: centroDe(anillos) };
}

export function proyectarPunto(lon: number | null, lat: number | null): [number, number] | null {
  if (lon == null || lat == null || !Number.isFinite(lon) || !Number.isFinite(lat)) return null;
  return proyectarLonLat(lon, lat);
}

/** La caja que abarca cajas y puntos; `null` si no hay nada. */
export function cajaQueAbarca(cajas: readonly Caja[], puntos: ReadonlyArray<readonly [number, number]> = []): Caja | null {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const c of cajas) {
    x0 = Math.min(x0, c[0]); y0 = Math.min(y0, c[1]); x1 = Math.max(x1, c[2]); y1 = Math.max(y1, c[3]);
  }
  for (const [x, y] of puntos) {
    x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
  }
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : null;
}

/** Una caja con un margen fijo en metros por lado: el límite de cámara de un nivel. */
export function conMargen(caja: Caja, metros: number): Caja {
  return [caja[0] - metros, caja[1] - metros, caja[2] + metros, caja[3] + metros];
}

/**
 * ¿El punto (x, y) cae dentro de los anillos (planos: x0, y0, x1, y1, …)? Par
 * e impar, como rellena el Canvas con "evenodd": un hueco no cuenta.
 */
export function dentroDeAnillos(x: number, y: number, anillos: readonly (readonly number[])[]): boolean {
  let dentro = false;
  for (const anillo of anillos) {
    const n = Math.floor(anillo.length / 2);
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
      const xi = anillo[i * 2], yi = anillo[i * 2 + 1];
      const xj = anillo[j * 2], yj = anillo[j * 2 + 1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro;
    }
  }
  return dentro;
}
