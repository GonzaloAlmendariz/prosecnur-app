/**
 * Encuadre de un movimiento de subsanación (M6): la manzana que cede y la que recibe, con aire alrededor para que se
 * lean las calles que las unen. Dos manzanas vecinas encuadradas solas llenan el mapa con dos bloques; por eso el
 * encuadre abarca al menos `minimoM` metros por lado.
 */

export type LonLat = { lon: number; lat: number };

/** Metros por grado en Lima (latitud -12): los mismos órdenes que usa la geometría de Hojas de ruta. */
const METROS_POR_GRADO_LAT = 110_600;
const METROS_POR_GRADO_LON = 108_900;

/**
 * Las esquinas de la caja que encuadra los dos puntos con un lado mínimo de `minimoM` metros, centrada en ellos. Se
 * pasan a la proyección como puntos extra: la proyección encuadra todo lo que recibe.
 */
export function esquinasDeEncuadre(a: LonLat, b: LonLat, minimoM = 700): LonLat[] {
  const lon0 = Math.min(a.lon, b.lon), lon1 = Math.max(a.lon, b.lon);
  const lat0 = Math.min(a.lat, b.lat), lat1 = Math.max(a.lat, b.lat);
  const medioLon = (lon0 + lon1) / 2, medioLat = (lat0 + lat1) / 2;
  const mitadLon = Math.max(lon1 - lon0, minimoM / METROS_POR_GRADO_LON) / 2;
  const mitadLat = Math.max(lat1 - lat0, minimoM / METROS_POR_GRADO_LAT) / 2;
  return [
    { lon: medioLon - mitadLon, lat: medioLat - mitadLat },
    { lon: medioLon + mitadLon, lat: medioLat + mitadLat },
  ];
}

