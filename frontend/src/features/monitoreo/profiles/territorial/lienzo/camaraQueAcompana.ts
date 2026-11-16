import { aPantalla, encuadre, type Caja, type Tamano } from "../../../../hojasRuta/mapa/lienzo/camara";
import { cajaQueAbarca } from "./geometria";
import { TAMANO_DE_TARJETA } from "./tarjetaEmergente";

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
 * - `hayLugarParaTarjeta(punto, tamano, zona)`: si la tarjeta entera cabe
 *   centrada sobre el punto (en ancho) y arriba o abajo de él (en alto).
 * - `cajaConLugarParaTarjeta({ caja, llegado, tamano, pad, franjas, zona })`:
 *   la caja del vuelo ampliada lo justo del lado del borde para que el punto
 *   que llega no quede pegado a él y su tarjeta quepa.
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

/** La franja donde se puede dibujar la tarjeta: bajo la miga (`arriba`) y sobre la leyenda (`abajo`, desde el pie). */
export type ZonaDeTarjeta = { arriba: number; abajo: number };

/** Píxeles que le faltan al punto, por lado, para que la tarjeta entera quepa junto a él. */
function faltaParaTarjeta(punto: readonly [number, number], tamano: Tamano, zona: ZonaDeTarjeta) {
  const { ancho, alto, separacion, margen } = TAMANO_DE_TARJETA;
  const [x, y] = punto;
  const minimoX = margen + ancho / 2 + margen;
  const izquierda = Math.max(0, minimoX - x);
  const derecha = Math.max(0, x - (tamano.w - minimoX));
  // Basta un lado en alto: arriba del punto o abajo, sobre la leyenda.
  const arriba = Math.max(0, zona.arriba + separacion + alto - y);
  const abajo = Math.max(0, y + separacion + alto - (tamano.h - zona.abajo));
  return { izquierda, derecha, arriba, abajo, alto: arriba > 0 && abajo > 0 ? Math.min(arriba, abajo) : 0 };
}

export function hayLugarParaTarjeta(punto: readonly [number, number], tamano: Tamano, zona: ZonaDeTarjeta): boolean {
  const falta = faltaParaTarjeta(punto, tamano, zona);
  return falta.izquierda === 0 && falta.derecha === 0 && falta.alto === 0;
}

/**
 * La caja del vuelo de la cámara que acompaña, ampliada del lado del borde
 * hasta que el punto que llega deja lugar a su tarjeta entera: centrada en
 * ancho y arriba o abajo en alto. En la UMP 67 a 1024 x 600 la cámara dejaba
 * el 9 junto al borde derecho y su tarjeta, sin otro lugar, tapaba el 2.
 * Amplía la caja, no la corre: lo que la caja abarcaba (la manzana) sigue
 * dentro. Si la franja libre es más baja que la tarjeta, no hay ampliación
 * que valga en alto y sólo se corrige el ancho.
 */
export function cajaConLugarParaTarjeta({
  caja,
  llegado,
  tamano,
  pad,
  franjas,
  zona,
}: {
  caja: Caja;
  llegado: readonly [number, number];
  tamano: Tamano;
  pad: number;
  franjas: { arriba: number; abajo: number };
  zona: ZonaDeTarjeta;
}): Caja {
  if (!tamano.w || !tamano.h) return caja;
  const { alto, separacion } = TAMANO_DE_TARJETA;
  const corregirAlto = tamano.h - zona.arriba - zona.abajo >= separacion + alto + 2;
  let actual: [number, number, number, number] = [caja[0], caja[1], caja[2], caja[3]];
  for (let vuelta = 0; vuelta < 40; vuelta += 1) {
    const camara = encuadre(actual, tamano, pad, 0, franjas);
    const falta = faltaParaTarjeta(aPantalla(camara, tamano, llegado[0], llegado[1]), tamano, zona);
    const altoQueFalta = corregirAlto ? falta.alto : 0;
    if (!falta.izquierda && !falta.derecha && !altoQueFalta) break;
    // Ampliar un lado acerca el punto al centro y aleja la cámara a la vez: de a lo que falta, en vueltas, para no
    // pasarse (el punto queda junto al límite, no en el centro).
    const metros = (px: number) => (px + 0.5) / camara.s;
    if (falta.izquierda) actual = [actual[0] - metros(falta.izquierda), actual[1], actual[2], actual[3]];
    if (falta.derecha) actual = [actual[0], actual[1], actual[2] + metros(falta.derecha), actual[3]];
    if (altoQueFalta) {
      // Del lado que menos falta: arriba si el punto queda alto, abajo si queda bajo.
      actual = falta.arriba <= falta.abajo
        ? [actual[0], actual[1] - metros(falta.arriba), actual[2], actual[3]]
        : [actual[0], actual[1], actual[2], actual[3] + metros(falta.abajo)];
    }
  }
  return actual;
}
