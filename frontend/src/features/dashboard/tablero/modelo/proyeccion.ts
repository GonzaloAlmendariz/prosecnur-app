/**
 * Proyección y geometría de los mapas del tablero (plan, etapa E6; prototipo
 * `bloques.js`, `mapa`). Los contornos llegan del motor en grados
 * (`GET /geo`, `recursos/geo.json`); aquí se pasan a un lienzo de 600 por 450
 * con una proyección equirrectangular corregida por la latitud media, que en
 * la escala de una ciudad o una región no deforma a la vista.
 *
 * Todo es geometría del dibujo: posiciones, zoom, radios y tonos. Ninguna cifra
 * se calcula aquí; las que se dibujan son las que publicó R.
 *
 * Puro: sin React ni la app. Lo prueba `proyeccion.test.ts`.
 */

export const ANCHO_DEL_MAPA = 600;
export const ALTO_DEL_MAPA = 450;

/** `[lon_min, lat_min, lon_max, lat_max]`. */
export type Vista = readonly [number, number, number, number];

export type Proyeccion = {
  x: (lon: number) => number;
  y: (lat: number) => number;
  /** Kilómetros por unidad del lienzo, para la barra de escala. */
  kmPorUnidad: number;
};

const KM_POR_GRADO = 111.32;

/**
 * Proyección que encuadra la vista en el lienzo, centrada y sin deformar: la
 * caja se agranda en un eje hasta tener la razón del lienzo.
 */
export function proyectar(vista: Vista, ancho = ANCHO_DEL_MAPA, alto = ALTO_DEL_MAPA): Proyeccion {
  const [x0, y0, x1, y1] = vista;
  const kx = Math.cos((((y0 + y1) / 2) * Math.PI) / 180);
  let pw = Math.max(1e-9, (x1 - x0) * kx);
  let ph = Math.max(1e-9, y1 - y0);
  const razon = ancho / alto;
  if (pw / ph > razon) ph = pw / razon;
  else pw = ph * razon;
  const cx = ((x0 + x1) / 2) * kx;
  const cy = (y0 + y1) / 2;
  return {
    x: (lon) => ((lon * kx - (cx - pw / 2)) / pw) * ancho,
    y: (lat) => ((cy + ph / 2 - lat) / ph) * alto,
    kmPorUnidad: (ph * KM_POR_GRADO) / alto,
  };
}

/** Camino SVG de los anillos de un área (cada anillo, `[lon, lat, lon, lat, ...]`, cerrado). */
export function caminoDeAnillos(anillos: readonly (readonly number[])[], p: Proyeccion): string {
  return anillos
    .map((r) => {
      let s = "";
      for (let i = 0; i + 1 < r.length; i += 2) s += `${i ? "L" : "M"}${p.x(r[i]).toFixed(1)} ${p.y(r[i + 1]).toFixed(1)}`;
      return s ? `${s}Z` : "";
    })
    .join("");
}

/** Caja de los anillos en grados, o `null` si no tienen puntos. */
export function cajaDeAnillos(anillos: readonly (readonly number[])[]): Vista | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const r of anillos) {
    for (let i = 0; i + 1 < r.length; i += 2) {
      x0 = Math.min(x0, r[i]);
      x1 = Math.max(x1, r[i]);
      y0 = Math.min(y0, r[i + 1]);
      y1 = Math.max(y1, r[i + 1]);
    }
  }
  return Number.isFinite(x0) ? [x0, y0, x1, y1] : null;
}

/** Barra de escala: un largo redondo (1, 2 o 5 por potencia de 10) que no pase de un cuarto del lienzo. */
export function barraDeEscala(p: Proyeccion, k = 1, ancho = ANCHO_DEL_MAPA): { km: number; largo: number } {
  const kmPorUnidad = p.kmPorUnidad / Math.max(1e-9, k);
  const maximo = (ancho / 4) * kmPorUnidad;
  const potencia = 10 ** Math.floor(Math.log10(Math.max(maximo, 1e-9)));
  const km = [5, 2, 1].map((f) => f * potencia).find((x) => x <= maximo) ?? potencia;
  return { km, largo: km / kmPorUnidad };
}

/** Zoom del mapa: escala `k` y desplazamiento en unidades del lienzo. */
export type Zoom = { k: number; tx: number; ty: number };
export const ZOOM_INICIAL: Zoom = { k: 1, tx: 0, ty: 0 };
export const ZOOM_MAXIMO = 8;

/** El desplazamiento que deja el lienzo cubierto: con zoom no se ve vacío fuera del mapa. */
function acotar(z: Zoom, ancho: number, alto: number): Zoom {
  const k = Math.min(ZOOM_MAXIMO, Math.max(1, z.k));
  return { k, tx: Math.min(0, Math.max(ancho - ancho * k, z.tx)), ty: Math.min(0, Math.max(alto - alto * k, z.ty)) };
}

/** Acerca o aleja por un factor, dejando quieto el punto `(px, py)` del lienzo. */
export function zoomEn(z: Zoom, factor: number, px: number, py: number, ancho = ANCHO_DEL_MAPA, alto = ALTO_DEL_MAPA): Zoom {
  const k = Math.min(ZOOM_MAXIMO, Math.max(1, z.k * factor));
  const r = k / z.k;
  return acotar({ k, tx: px - (px - z.tx) * r, ty: py - (py - z.ty) * r }, ancho, alto);
}

/** Desplaza el mapa ya acercado. */
export function desplazar(z: Zoom, dx: number, dy: number, ancho = ANCHO_DEL_MAPA, alto = ALTO_DEL_MAPA): Zoom {
  return acotar({ k: z.k, tx: z.tx + dx, ty: z.ty + dy }, ancho, alto);
}

/** Zoom que encuadra una caja del lienzo (doble clic sobre un área), con margen. */
export function encuadrar(caja: { x0: number; y0: number; x1: number; y1: number }, ancho = ANCHO_DEL_MAPA, alto = ALTO_DEL_MAPA): Zoom {
  const w = Math.max(1, caja.x1 - caja.x0);
  const h = Math.max(1, caja.y1 - caja.y0);
  const k = Math.min(ZOOM_MAXIMO, Math.max(1, Math.min(ancho / (w * 1.6), alto / (h * 1.6))));
  const cx = (caja.x0 + caja.x1) / 2;
  const cy = (caja.y0 + caja.y1) / 2;
  return acotar({ k, tx: ancho / 2 - cx * k, ty: alto / 2 - cy * k }, ancho, alto);
}

/** Un punto del lienzo con el zoom aplicado. */
export function conZoom(z: Zoom, x: number, y: number): { x: number; y: number } {
  return { x: x * z.k + z.tx, y: y * z.k + z.ty };
}

/** Posición de 0 a 1 de un valor entre el menor y el mayor publicados (tono del área). */
export function tonoRelativo(valor: number, min: number, max: number): number {
  return max > min ? Math.max(0, Math.min(1, (valor - min) / (max - min))) : 1;
}

/** Radio de una burbuja: el área del círculo es proporcional al valor (radio por raíz cuadrada). */
export function radioDeBurbuja(valor: number, maximo: number, radioMaximo = 34): number {
  if (!(maximo > 0) || !(valor > 0)) return 0;
  return Math.sqrt(Math.min(1, valor / maximo)) * radioMaximo;
}
