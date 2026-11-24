/**
 * Dónde se abre el menú de una opción (diseño del menú de una opción; prototipo aprobado, `menu-opcion.js`, `colocar`):
 * pegado a la opción pulsada, con una flecha que apunta al punto pulsado. Debajo; si no cabe, encima, a la derecha o a
 * la izquierda, el primer lado donde entra completo sin salir del escenario. Si no entra completo en ninguno, toma el
 * lado con más sitio y su lista se desplaza dentro del menú. Nunca tapa la opción pulsada.
 *
 * Geometría pura sobre rectángulos en píxeles de pantalla (los del escenario y la opción). Lo prueba
 * `colocacion.test.ts`.
 */

export type Rect = { left: number; top: number; right: number; bottom: number };
export type Lado = "abajo" | "arriba" | "derecha" | "izquierda";

export type Colocacion = {
  lado: Lado;
  /** Esquina de arriba a la izquierda del menú, en las coordenadas de los rectángulos. */
  x: number;
  y: number;
  /** Alto máximo de la lista cuando el menú no entra completo (se desplaza dentro), o `null`. */
  altoMaximo: number | null;
  /** Posición de la flecha a lo largo del borde del menú que mira a la opción. */
  flecha: number;
};

/** Separación entre la opción y el menú (deja sitio a la flecha). */
export const HUECO_DEL_MENU = 10;
/** Margen que el menú deja con el borde del escenario. */
export const MARGEN_DEL_MENU = 8;
/** Alto mínimo útil de un menú que se desplaza: menos, no se lee. */
export const ALTO_MINIMO_DEL_MENU = 140;

const acotar = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * El lugar del menú de `ancho` por `alto` junto a `ancla` dentro de `limite`. `punto` es donde se pulsó (con el
 * teclado, `null`: la flecha apunta al centro de la opción).
 */
export function colocarMenu(ancla: Rect, limite: Rect, ancho: number, alto: number, punto: { x: number; y: number } | null): Colocacion {
  const lim = { l: limite.left + MARGEN_DEL_MENU, r: limite.right - MARGEN_DEL_MENU, t: limite.top + MARGEN_DEL_MENU, b: limite.bottom - MARGEN_DEL_MENU };
  const px = acotar(punto ? punto.x : ancla.left + 24, ancla.left, ancla.right);
  const py = punto ? acotar(punto.y, ancla.top, ancla.bottom) : (ancla.top + ancla.bottom) / 2;
  const xVertical = acotar(px - 28, lim.l, Math.max(lim.l, lim.r - ancho));
  const yLateral = (h: number) => acotar(py - 34, lim.t, Math.max(lim.t, lim.b - h));
  const altoUtil = lim.b - lim.t;
  const cabeAlLado = (lado: "derecha" | "izquierda") => (lado === "derecha" ? ancla.right + HUECO_DEL_MENU + ancho <= lim.r : ancla.left - HUECO_DEL_MENU - ancho >= lim.l);
  const lados: { lado: Lado; cabe: boolean; sitio: number; x: number; y: number }[] = [
    { lado: "abajo", cabe: ancla.bottom + HUECO_DEL_MENU + alto <= lim.b, sitio: lim.b - (ancla.bottom + HUECO_DEL_MENU), x: xVertical, y: ancla.bottom + HUECO_DEL_MENU },
    { lado: "arriba", cabe: ancla.top - HUECO_DEL_MENU - alto >= lim.t, sitio: ancla.top - HUECO_DEL_MENU - lim.t, x: xVertical, y: ancla.top - HUECO_DEL_MENU - alto },
    { lado: "derecha", cabe: cabeAlLado("derecha") && alto <= altoUtil, sitio: cabeAlLado("derecha") ? altoUtil : -1, x: ancla.right + HUECO_DEL_MENU, y: yLateral(alto) },
    { lado: "izquierda", cabe: cabeAlLado("izquierda") && alto <= altoUtil, sitio: cabeAlLado("izquierda") ? altoUtil : -1, x: ancla.left - HUECO_DEL_MENU - ancho, y: yLateral(alto) },
  ];
  const flechaDe = (lado: Lado, x: number, y: number, h: number) =>
    lado === "abajo" || lado === "arriba" ? acotar(px - x - 6, 14, ancho - 26) : acotar(py - y - 6, 14, Math.max(14, h - 26));
  const entero = lados.find((l) => l.cabe);
  if (entero) return { lado: entero.lado, x: entero.x, y: entero.y, altoMaximo: null, flecha: flechaDe(entero.lado, entero.x, entero.y, alto) };

  // Ninguno entero: el lado vertical con más sitio, salvo que a un lado quepa de ancho (ahí se usa todo el alto).
  const elegido = lados.reduce((a, b) => (b.sitio > a.sitio ? b : a));
  const altoMaximo = Math.max(ALTO_MINIMO_DEL_MENU, Math.floor(elegido.sitio));
  const h = Math.min(alto, altoMaximo);
  const y = elegido.lado === "abajo" ? ancla.bottom + HUECO_DEL_MENU : elegido.lado === "arriba" ? ancla.top - HUECO_DEL_MENU - h : yLateral(h);
  return { lado: elegido.lado, x: elegido.x, y, altoMaximo, flecha: flechaDe(elegido.lado, elegido.x, y, h) };
}

/** ¿Dos rectángulos se pisan? Bordes que se tocan no cuentan. */
export function sePisanRects(a: Rect, b: Rect): boolean {
  return a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;
}

/** El rectángulo que une varios (la opción en sus distintas formas: rótulo, barra y cifra; segmento y leyenda). */
export function unirRects(rs: readonly Rect[]): Rect | null {
  const conTamano = rs.filter((r) => r.right - r.left > 0 || r.bottom - r.top > 0);
  // Sin ninguna forma con tamaño (aún sin dibujar), el punto de la primera: el menú se abre igual junto a ella.
  const vistos = conTamano.length ? conTamano : rs.slice(0, 1);
  if (!vistos.length) return null;
  return {
    left: Math.min(...vistos.map((r) => r.left)),
    top: Math.min(...vistos.map((r) => r.top)),
    right: Math.max(...vistos.map((r) => r.right)),
    bottom: Math.max(...vistos.map((r) => r.bottom)),
  };
}
