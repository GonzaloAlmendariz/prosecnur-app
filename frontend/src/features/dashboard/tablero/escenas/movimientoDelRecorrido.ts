/**
 * El ritmo único de un recorrido (diseño de escenas, sección "Movimiento"; prototipo aprobado, `R.Mov`): una sola curva y
 * una sola duración para el viaje entre escenas, el cambio de estado (barras y cifras que cuentan), el foco y comparar, y
 * 60 ms entre piezas que entran por partes. Decisión del lead del 2026-11-25, reversible: la curva del prototipo
 * (`cubic-bezier(0.2, 0, 0, 1)`) y 520 ms, la duración del prototipo del foco.
 *
 * Los mismos valores viven como tokens en `app/movimiento.css` (`--motion-recorrido`, `--motion-ease-recorrido`,
 * `--motion-recorrido-desfase`), que el visor publicado también carga; una prueba de contrato los mantiene iguales.
 *
 * Puro: sin React ni DOM. Superficie publicada: sin store, sin `src/lib`, `src/api` ni `src/components`.
 */

export const DURACION_DEL_RECORRIDO_MS = 520;
export const CURVA_DEL_RECORRIDO = "cubic-bezier(0.2, 0, 0, 1)";
/** Puntos de control de la curva, en el mismo orden que la función CSS. */
export const PUNTOS_DE_LA_CURVA = [0.2, 0, 0, 1] as const;
export const DESFASE_DEL_RECORRIDO_MS = 60;
/**
 * Cambio de página: la vista general de la página nueva se queda este tiempo después de su vuelo. El prototipo la dejaba
 * 760 ms; el dueño pidió un paso más ágil entre escenas (2026-12-09) y queda en un vistazo.
 */
export const PAUSA_EN_LA_VISTA_GENERAL_MS = 240;

/**
 * Comparar (prototipo de comparar, `partir.js` y `directa.js`, tabla de la guía): cada transformación dura un múltiplo
 * del ritmo del recorrido, con la misma curva. Los múltiplos conservan las duraciones medidas del prototipo con el ritmo
 * de 520 ms; si el ritmo cambia, todas cambian con él.
 *
 * - `simple`: partir a grupos, un grupo más o menos, de barras pegadas a puntos (520 ms).
 * - `dosTiempos`: de anillo a anillos, otra pregunta con la misma forma (640 ms).
 * - `conFicha`: otra forma, la marca se recoge en una ficha que viaja (700 ms).
 * - `tresTiempos`: de anillo a barra pasando por el total, en la división (760 ms).
 * - `retoma`: un cambio que llega a mitad de otro parte de lo que se ve (420 ms).
 * - `fundido`: la animación "Fundido" y el movimiento reducido (340 ms).
 */
export const MULTIPLOS_AL_COMPARAR = {
  simple: 1,
  dosTiempos: 16 / 13,
  conFicha: 35 / 26,
  tresTiempos: 19 / 13,
  retoma: 21 / 26,
  fundido: 17 / 26,
} as const;

export type TiempoAlComparar = keyof typeof MULTIPLOS_AL_COMPARAR;

/** Duración en ms de una transformación al comparar: su múltiplo del ritmo del recorrido. */
export const duracionAlComparar = (t: TiempoAlComparar): number => Math.round(DURACION_DEL_RECORRIDO_MS * MULTIPLOS_AL_COMPARAR[t]);

const bezier = (a: number, b: number, s: number): number => 3 * a * s * (1 - s) ** 2 + 3 * b * s ** 2 * (1 - s) + s ** 3;
const derivada = (a: number, b: number, s: number): number => 3 * a * (1 - s) ** 2 + 6 * (b - a) * s * (1 - s) + 3 * (1 - b) * s ** 2;

/**
 * Avance de la curva en la fracción de tiempo `t` (de 0 a 1), como lo resuelve el navegador para `cubic-bezier`:
 * busca el parámetro cuya x es `t` (Newton y, si no converge, bisección) y devuelve su y.
 */
export function avanceDeLaCurva(t: number, puntos: readonly [number, number, number, number] = PUNTOS_DE_LA_CURVA): number {
  if (!(t > 0)) return 0;
  if (t >= 1) return 1;
  const [x1, y1, x2, y2] = puntos;
  let s = t;
  for (let i = 0; i < 8; i += 1) {
    const dx = bezier(x1, x2, s) - t;
    if (Math.abs(dx) < 1e-6) return bezier(y1, y2, s);
    const d = derivada(x1, x2, s);
    if (Math.abs(d) < 1e-6) break;
    s -= dx / d;
  }
  let lo = 0;
  let hi = 1;
  s = t;
  for (let i = 0; i < 40; i += 1) {
    const x = bezier(x1, x2, s);
    if (Math.abs(x - t) < 1e-7) break;
    if (x < t) lo = s;
    else hi = s;
    s = (lo + hi) / 2;
  }
  return bezier(y1, y2, s);
}

/** Valor de una cifra que cuenta, a la fracción `t` del recorrido: el mismo avance que la barra que la acompaña. */
export function valorEnElRecorrido(desde: number, hasta: number, t: number): number {
  if (t >= 1) return hasta;
  return desde + (hasta - desde) * avanceDeLaCurva(t);
}
