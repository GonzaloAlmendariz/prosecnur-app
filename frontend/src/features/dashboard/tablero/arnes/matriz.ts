/**
 * La matriz de robustez: qué tamaños de celda se dibujan para cada tipo y cuánto mide cada uno.
 *
 * Los tamaños salen del catálogo (`modelo/catalogo.ts`): el mínimo que el lienzo permite, angosto y alto, ancho
 * y bajo, el de partida, el de partida junto a un vecino más alto y la página completa.
 */

import { CATALOGO } from "../modelo/catalogo";
import type { TipoBloque } from "../modelo/tipos";
import type { TipoDelArnes } from "./datosDelArnes";

export const TAMANOS = ["minimo", "angosto_alto", "ancho_bajo", "mediano", "vecino", "pagina"] as const;
export type Tamano = (typeof TAMANOS)[number];

export const NOMBRE_DE_TAMANO: Readonly<Record<Tamano, string>> = {
  minimo: "Mínimo",
  angosto_alto: "Angosto y alto",
  ancho_bajo: "Ancho y bajo",
  mediano: "Mediano",
  vecino: "Junto a un vecino más alto",
  pagina: "Página completa",
};

/** Fila y separación de la rejilla, en píxeles (`--tb-fila`, `--tb-separacion`). */
export const FILA = 36;
export const SEPARACION = 12;
export const ALTO_DEL_VECINO = 12;

/** Tipo del catálogo que dibuja cada tipo del arnés. */
export function tipoDeCatalogo(tipo: TipoDelArnes): TipoBloque {
  if (tipo === "cruce_agrupado") return "cruce";
  if (tipo === "comparar_bases") return "barras";
  return tipo;
}

/** Columnas y filas de un tamaño para un tipo. */
export function celdaDe(tipo: TipoDelArnes, tamano: Tamano): { ancho: number; alto: number } {
  const e = CATALOGO[tipoDeCatalogo(tipo)];
  switch (tamano) {
    case "minimo":
      return { ancho: e.minAncho, alto: e.minAlto };
    case "angosto_alto":
      return { ancho: e.minAncho, alto: 12 };
    case "ancho_bajo":
      return { ancho: 12, alto: e.minAlto };
    case "mediano":
      return { ancho: e.ancho, alto: e.alto };
    case "vecino":
      return { ancho: Math.min(6, e.ancho), alto: ALTO_DEL_VECINO };
    case "pagina":
      return { ancho: 12, alto: 14 };
  }
}

/** Ancho en píxeles de `columnas` columnas en una página de `anchoDePagina`. */
export function anchoEnPx(columnas: number, anchoDePagina: number): number {
  const columna = (anchoDePagina - 11 * SEPARACION) / 12;
  return columnas * columna + (columnas - 1) * SEPARACION;
}

/** Alto en píxeles de `filas` filas. */
export function altoEnPx(filas: number): number {
  return filas * FILA + (filas - 1) * SEPARACION;
}

/** Lugares de una lámina (ancho y alto en píxeles de la lámina de 1280 por 720) donde se prueba cada bloque. */
export const LUGARES_DE_LAMINA = [
  { clave: "lamina_mitad", nombre: "Media lámina", ancho: 560, alto: 440 },
  { clave: "lamina_entera", nombre: "Lámina entera", ancho: 1120, alto: 460 },
  { clave: "lamina_tercio", nombre: "Un tercio", ancho: 360, alto: 300 },
] as const;
