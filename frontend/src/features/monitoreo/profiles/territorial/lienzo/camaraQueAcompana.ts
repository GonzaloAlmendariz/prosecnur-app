import type { Caja } from "../../../../hojasRuta/mapa/lienzo/camara";
import { cajaQueAbarca } from "./geometria";

/**
 * Cámara que acompaña la reproducción. El lienzo vuela solo cuando cambia la
 * clave de su encuadre; esto decide CUÁNDO pedir un vuelo y A QUÉ caja.
 *
 * API:
 * - `claveDeJornada(dia, encuestador)`: la jornada de un formulario.
 * - `debeSeguir({ jornadaPrevia, jornada, enPantalla, tamano })`: vuela si el
 *   formulario es de otra jornada o cayó cerca del borde (fuera de la franja
 *   libre de la miga, la leyenda y la escala).
 * - `cajaDeJornada(puntos, minimo)`: lo que abarcan los formularios de la
 *   jornada que ya llegaron, con un lado mínimo en metros para no acercar de más.
 * - `VUELTA_AL_ENCUADRE_MS`: lo que espera al terminar antes de volver a
 *   encuadrar todo.
 */

export const VUELTA_AL_ENCUADRE_MS = 1400;

export function claveDeJornada(dia: string, encuestador: string): string {
  return `${dia}|${encuestador}`;
}

export function debeSeguir({
  jornadaPrevia,
  jornada,
  enPantalla,
  tamano,
  margen = { arriba: 70, abajo: 90, lados: 60 },
}: {
  jornadaPrevia: string | null;
  jornada: string;
  enPantalla: readonly [number, number] | null;
  tamano: { w: number; h: number } | null;
  margen?: { arriba: number; abajo: number; lados: number };
}): boolean {
  if (jornadaPrevia !== jornada) return true;
  if (!enPantalla || !tamano) return false;
  const [x, y] = enPantalla;
  return x < margen.lados || x > tamano.w - margen.lados || y < margen.arriba || y > tamano.h - margen.abajo;
}

export function cajaDeJornada(puntos: ReadonlyArray<readonly [number, number]>, minimo = 120): Caja | null {
  const caja = cajaQueAbarca([], puntos);
  if (!caja) return null;
  const cx = (caja[0] + caja[2]) / 2;
  const cy = (caja[1] + caja[3]) / 2;
  const mitadX = Math.max((caja[2] - caja[0]) / 2, minimo / 2);
  const mitadY = Math.max((caja[3] - caja[1]) / 2, minimo / 2);
  return [cx - mitadX, cy - mitadY, cx + mitadX, cy + mitadY];
}
