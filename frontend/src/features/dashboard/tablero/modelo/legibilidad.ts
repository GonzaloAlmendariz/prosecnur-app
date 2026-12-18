/**
 * Legibilidad del color en las láminas: contraste y colores que se confunden con una visión del color atípica.
 *
 * - Contraste: la razón de WCAG 2 (1 a 21) entre dos colores. Un texto pide 4.5 (criterio 1.4.3) y una marca de datos
 *   que se distingue del fondo pide 3 (criterio 1.4.11, contraste de lo que no es texto).
 * - Visión del color: la simulación de Machado, Oliveira y Fernandes (2009) con severidad completa para la protanopía y
 *   la deuteranopía (juntas, cerca del 8 % de los hombres) y la tritanopía, sobre RGB lineal. Dos colores de una misma
 *   lista "se confunden" cuando su diferencia en CIELAB (ΔE 1976) queda por debajo de `DIFERENCIA_MINIMA` en alguna
 *   de las tres simulaciones, aunque a la vista común se distingan.
 *
 * Archivo puro: lo usan la revisión del guion (`buenasPracticas.ts`) y sus pruebas sobre las paletas de la casa.
 */

export type Rgb = readonly [number, number, number];
export type VisionDelColor = "protanopia" | "deuteranopia" | "tritanopia";

export const VISIONES: readonly VisionDelColor[] = ["protanopia", "deuteranopia", "tritanopia"];
export const NOMBRE_DE_VISION: Readonly<Record<VisionDelColor, string>> = {
  protanopia: "protanopía",
  deuteranopia: "deuteranopía",
  tritanopia: "tritanopía",
};

/** Razón mínima para un texto (WCAG 1.4.3) y para una marca de datos contra su fondo (WCAG 1.4.11). */
export const CONTRASTE_TEXTO = 4.5;
export const CONTRASTE_MARCA = 3;
/** ΔE 1976 por debajo del cual dos colores vecinos se leen como el mismo. */
export const DIFERENCIA_MINIMA = 12;

/** `#rgb` o `#rrggbb` a sus tres canales de 0 a 255; `null` si no es un color. */
export function rgbDe(hex: string): Rgb | null {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return null;
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join("") : m[1];
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

const lineal = (c: number): number => {
  const x = c / 255;
  return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
};
const gamma = (x: number): number => {
  const y = Math.min(1, Math.max(0, x));
  return Math.round(255 * (y <= 0.0031308 ? 12.92 * y : 1.055 * y ** (1 / 2.4) - 0.055));
};

/** Luminancia relativa de WCAG 2. */
export function luminancia(rgb: Rgb): number {
  const [r, g, b] = rgb.map(lineal);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste de WCAG 2 entre dos colores, de 1 a 21. `null` si alguno no es un color. */
export function contraste(a: string, b: string): number | null {
  const x = rgbDe(a);
  const y = rgbDe(b);
  if (!x || !y) return null;
  const [l1, l2] = [luminancia(x), luminancia(y)].sort((p, q) => q - p);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Matrices de Machado et al. (2009), severidad 1.0, sobre RGB lineal. */
const MATRICES: Readonly<Record<VisionDelColor, readonly (readonly number[])[]>> = {
  protanopia: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deuteranopia: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritanopia: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
};

/** El color como lo ve una persona con esa visión. */
export function simular(rgb: Rgb, vision: VisionDelColor): Rgb {
  const v = rgb.map(lineal);
  const m = MATRICES[vision];
  return [0, 1, 2].map((i) => gamma(m[i][0] * v[0] + m[i][1] * v[1] + m[i][2] * v[2])) as unknown as Rgb;
}

/** CIELAB con blanco D65. */
export function lab(rgb: Rgb): Rgb {
  const [r, g, b] = rgb.map(lineal);
  const x = (0.4124 * r + 0.3576 * g + 0.1805 * b) / 0.95047;
  const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  const z = (0.0193 * r + 0.1192 * g + 0.9505 * b) / 1.08883;
  const f = (t: number) => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const [fx, fy, fz] = [f(x), f(y), f(z)];
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** ΔE 1976 entre dos colores. */
export function diferencia(a: Rgb, b: Rgb): number {
  const [p, q] = [lab(a), lab(b)];
  return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

export type ParConfundido = { a: string; b: string; vision: VisionDelColor; diferencia: number };

/**
 * Pares de colores que se distinguen a la vista común pero se confunden con alguna visión atípica. De cada par devuelve
 * la visión con la menor diferencia. Los colores que ya se confunden a la vista común no cuentan: es otro problema.
 */
export function paresConfundidos(colores: readonly string[]): ParConfundido[] {
  const lista = [...new Set(colores.map((c) => c.toLowerCase()))].map((hex) => ({ hex, rgb: rgbDe(hex) })).filter((x): x is { hex: string; rgb: Rgb } => x.rgb !== null);
  const pares: ParConfundido[] = [];
  for (let i = 0; i < lista.length; i += 1) {
    for (let j = i + 1; j < lista.length; j += 1) {
      const [x, y] = [lista[i], lista[j]];
      if (diferencia(x.rgb, y.rgb) < DIFERENCIA_MINIMA) continue;
      let peor: ParConfundido | null = null;
      for (const vision of VISIONES) {
        const d = diferencia(simular(x.rgb, vision), simular(y.rgb, vision));
        if (d < DIFERENCIA_MINIMA && (!peor || d < peor.diferencia)) peor = { a: x.hex, b: y.hex, vision, diferencia: d };
      }
      if (peor) pares.push(peor);
    }
  }
  return pares;
}
