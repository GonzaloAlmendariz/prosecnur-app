/**
 * Reparto del ancho entre el gráfico comparado y su tabla (diseño de comparar gráficos, "Reparto entre gráfico y
 * tabla"; prototipo `tmp/revamp-comparar/js/reparto.js`): Gráfico, Ambos o Tabla.
 *
 * La posición `t` va de 0 (solo gráfico) a 2 (solo tabla), con 1 en Ambos. Cualquier valor intermedio es una lámina
 * completa (`geometriaDelReparto.ts`), así que el divisor se arrastra uno a uno y, al soltar, va a su imán con el
 * ritmo del movimiento. Ningún reparto cambia una cifra ni su base: solo cuánto sitio tiene el gráfico y cuánto la
 * tabla.
 *
 * Archivo puro: lo prueba `reparto.test.ts`.
 */

import type { FormaDibujada, TipoDeComparar } from "../../../escenas/formaComparada";

export type Reparto = "grafico" | "ambos" | "tabla";

export const REPARTOS: readonly Reparto[] = ["grafico", "ambos", "tabla"];

/** Nombre visible de cada paso. */
export const NOMBRE_DEL_REPARTO: Readonly<Record<Reparto, string>> = { grafico: "Gráfico", ambos: "Ambos", tabla: "Tabla" };

/** Posición de cada imán. */
export const T_DEL_REPARTO: Readonly<Record<Reparto, number>> = { grafico: 0, ambos: 1, tabla: 2 };

export const esReparto = (x: unknown): x is Reparto => x === "grafico" || x === "ambos" || x === "tabla";

const acotar = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));

/** El imán más cercano a una posición. */
export const repartoMasCercano = (t: number): Reparto => REPARTOS[Math.round(acotar(Number.isFinite(t) ? t : 1, 0, 2))];

/**
 * Ancho mínimo del gráfico, en unidades de lámina, para ver gráfico y tabla a la vez (prototipo `MIN`): 190 u en una
 * lámina entera y 200 u en media lámina, donde la letra pesa más.
 */
export const MINIMO_DEL_GRAFICO_U = 190;
export const MINIMO_DEL_GRAFICO_MEDIA_U = 200;
/** Una caja más angosta que esto (en unidades de lámina) es media lámina (prototipo, `L.w < 700`). */
export const ANCHO_DE_MEDIA_LAMINA_U = 700;

/** Ancho mínimo del gráfico, en las mismas unidades que `anchoDeLaCaja`. */
export const minimoDelGrafico = (anchoDeLaCaja: number, u: number): number =>
  (anchoDeLaCaja < ANCHO_DE_MEDIA_LAMINA_U * u ? MINIMO_DEL_GRAFICO_MEDIA_U : MINIMO_DEL_GRAFICO_U) * u;

/**
 * Con qué empieza un gráfico que nadie repartió: Gráfico si en Ambos le quedaría menos del ancho mínimo; si no, Ambos.
 * `graficoEnAmbos`: ancho del gráfico en Ambos; `u`: una unidad de lámina en la celda real.
 */
export function repartoInicial(graficoEnAmbos: number, anchoDeLaCaja: number, u: number): Reparto {
  return graficoEnAmbos < minimoDelGrafico(anchoDeLaCaja, u) ? "grafico" : "ambos";
}

/**
 * El reparto que se ve: Gráfico y Tabla se respetan; Ambos (o nada pedido) es el inicial, porque donde no caben los dos
 * Ambos se ve como Gráfico (prototipo, `tReparto`).
 */
export const repartoVisto = (pedido: Reparto | null | undefined, inicial: Reparto): Reparto => (pedido && pedido !== "ambos" ? pedido : inicial);

/** Aviso del control cuando se pide Ambos y no caben los dos. */
export const avisoDelReparto = (pedido: Reparto | null | undefined, visto: Reparto): string | null =>
  pedido === "ambos" && visto !== "ambos" ? "En este ancho no caben los dos." : null;

/** Los nombres de los grupos de una lista caben al lado de su barra: hasta 6 grupos con nombres de hasta 18 letras. */
export const MAXIMO_DE_GRUPOS_EN_LISTA = 6;
export const MAXIMO_DE_LETRAS_EN_LISTA = 18;
export const listaReparte = (nombres: readonly string[]): boolean =>
  nombres.length > 0 && nombres.length <= MAXIMO_DE_GRUPOS_EN_LISTA && Math.max(...nombres.map((s) => s.length)) <= MAXIMO_DE_LETRAS_EN_LISTA;

/**
 * Por qué un gráfico comparado no ofrece el reparto; `null` si lo ofrece (puntos, y lista de pocos grupos con nombres
 * cortos). Es lo que dice la acción apagada.
 */
export function motivoSinReparto(forma: FormaDibujada | null | undefined, tipo: TipoDeComparar | null | undefined, nombresDeGrupos: readonly string[] = []): string | null {
  if (!forma) return "Sin comparación no hay tabla al lado.";
  if (forma === "puntos") return null;
  if (forma === "lista") return listaReparte(nombresDeGrupos) ? null : "Los nombres de los grupos ocupan ese ancho.";
  if (forma === "calor" || forma === "calorGirado" || forma === "apiladas") return "Las cifras ya están en sus celdas.";
  if (tipo === "mapa" || tipo === "cobertura") return "El mapa no tiene tabla propia.";
  if (forma === "tabla") return "Es solo tabla.";
  if (forma === "superpuestas" && tipo === "radar") return "El tamaño del radar depende del alto, no del ancho.";
  return "Este gráfico no tiene tabla al lado.";
}

/**
 * Posiciones del divisor en cada imán, en el orden Gráfico, Ambos y Tabla. En los puntos el gráfico gana hacia la
 * derecha (la tabla está a la derecha); en la lista, hacia la izquierda (la tabla son los nombres).
 */
export type Imanes = readonly [grafico: number, ambos: number, tabla: number];

/** `t` (0 a 2) que corresponde a una posición `x` del divisor; uno a uno entre imanes y quieto fuera de ellos. */
export function tDesdeX(imanes: Imanes, x: number): number {
  const [g, a, t] = imanes;
  const s = Math.sign(g - t) || 1;
  if ((x - a) * s >= 0) return 1 - acotar((x - a) / (g - a || s), 0, 1);
  return 1 + acotar((x - a) / (t - a || -s), 0, 1);
}

/** Posición `x` del divisor en una `t` cualquiera: lo inverso de `tDesdeX`. */
export function xDesdeT(imanes: Imanes, t: number): number {
  const [g, a, ta] = imanes;
  const q = acotar(t, 0, 2);
  return q <= 1 ? g + (a - g) * q : a + (ta - a) * (q - 1);
}

/** Duración base del viaje al imán (el recorrido) y la fracción mínima, para que un paso corto no sea un salto. */
export const DURACION_DEL_IMAN_MS = 520;
export const FRACCION_MINIMA_DEL_IMAN = 0.45;

/** Cuánto dura ir de `desde` a `hasta`: la duración del movimiento por la distancia (1 = un imán), con su mínimo. */
export const duracionHastaElIman = (desde: number, hasta: number, duracion = DURACION_DEL_IMAN_MS): number =>
  duracion * Math.max(FRACCION_MINIMA_DEL_IMAN, Math.min(1, Math.abs(hasta - desde)));

/**
 * El reparto al que lleva una tecla del divisor, o `null` si la tecla no es suya. Las flechas mueven el divisor un imán
 * en su sentido en pantalla; Inicio lo lleva al extremo izquierdo y Fin al derecho.
 */
export function repartoDeLaTecla(tecla: string, t: number, imanes: Imanes): Reparto | null {
  const actual = Math.round(acotar(t, 0, 2));
  // s > 0: el gráfico gana hacia la derecha (puntos).
  const s = Math.sign(imanes[0] - imanes[2]) || 1;
  const paso = (q: number) => REPARTOS[acotar(actual - q * s, 0, 2)];
  if (tecla === "ArrowRight") return paso(1);
  if (tecla === "ArrowLeft") return paso(-1);
  if (tecla === "Home") return s > 0 ? "tabla" : "grafico";
  if (tecla === "End") return s > 0 ? "grafico" : "tabla";
  return null;
}

/** Transición suave de 0 a 1 entre `a` y `b` (smoothstep). */
export function suave(v: number, a: number, b: number): number {
  const x = acotar((v - a) / (b - a || 1), 0, 1);
  return x * x * (3 - 2 * x);
}

/** Valor del divisor para `aria-valuenow`, de 0 a 100. */
export const valorDelDivisor = (t: number): number => Math.round(acotar(t, 0, 2) * 50);
