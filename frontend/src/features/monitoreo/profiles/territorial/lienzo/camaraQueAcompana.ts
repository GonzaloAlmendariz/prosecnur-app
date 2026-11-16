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
 * - `cajaParaSeguir({ manzanas, llegado, jornada })`: la caja del vuelo de la
 *   reproducción: la manzana de la UMP, el formulario que acaba de llegar
 *   (esté a la distancia que esté) y los de su jornada cerca de la manzana.
 * - `limiteQueAbarca(caja, puntos, margen)`: el límite de cámara del nivel
 *   ampliado a los formularios, para que ninguno quede fuera de su alcance.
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

/**
 * La caja a la que vuela la cámara cuando llega un formulario en la
 * reproducción. El formulario que llega entra SIEMPRE, también el lejano
 * (904 m en la UMP 67): antes la caja sólo tomaba los de su jornada a menos de
 * 400 m y el lejano quedaba clavado al borde como flecha. La manzana de la
 * UMP entra siempre, para que se lea dónde cayó respecto de ella; los de la
 * jornada que están cerca (hasta `cerca` metros) completan el cuadro.
 */
export function cajaParaSeguir({
  manzanas,
  llegado,
  jornada = [],
  minimo = 120,
}: {
  manzanas: ReadonlyArray<Caja>;
  llegado: readonly [number, number];
  /** Los de la jornada ya llegados que están cerca de la manzana. */
  jornada?: ReadonlyArray<readonly [number, number]>;
  minimo?: number;
}): Caja {
  const caja = cajaQueAbarca(manzanas, [llegado, ...jornada]) ?? [llegado[0], llegado[1], llegado[0], llegado[1]];
  const cx = (caja[0] + caja[2]) / 2;
  const cy = (caja[1] + caja[3]) / 2;
  const mitadX = Math.max((caja[2] - caja[0]) / 2, minimo / 2);
  const mitadY = Math.max((caja[3] - caja[1]) / 2, minimo / 2);
  return [cx - mitadX, cy - mitadY, cx + mitadX, cy + mitadY];
}

/** El límite de cámara de un nivel con los formularios dentro, más un margen en metros por lado. */
export function limiteQueAbarca(caja: Caja | null, puntos: ReadonlyArray<readonly [number, number]>, margen: number): Caja | null {
  const todo = cajaQueAbarca(caja ? [caja] : [], puntos);
  return todo ? [todo[0] - margen, todo[1] - margen, todo[2] + margen, todo[3] + margen] : null;
}
