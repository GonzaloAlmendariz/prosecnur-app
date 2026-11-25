/**
 * Cálculo de color para Colores por lista (auditoría del editor, E14; prototipo `js/paletas.js`): conversión entre
 * sRGB y OKLab, rampas interpoladas en OKLab, simulación de daltonismo, el generador de paletas desde un color base y
 * los colores dominantes de una imagen.
 *
 * - Interpolación en OKLab: los pasos de un degradado se ven parejos.
 * - Simulación de Machado, Oliveira y Fernandes (2009), severidad 1, sobre sRGB lineal.
 * - Una paleta es apta para daltonismo si ningún par (o ningún par vecino, si es ordenada) se acerca a menos de 8
 *   unidades de OKLab en deuteranopía y en protanopía; es legible en grises si la luminosidad separa cada par en 6.
 *
 * Puro: sin React ni el DOM. Todos los colores son `#rrggbb` en minúsculas.
 */

export type Rgb = readonly [number, number, number];
type Lab = [number, number, number];

const HEX6 = /^#?([0-9a-f]{6})$/i;

/** `#rrggbb` en minúsculas para un texto que es un color de seis cifras (con o sin `#`), o `null`. */
export function normalizarHex(texto: string): string | null {
  const m = HEX6.exec(texto.trim());
  return m ? `#${m[1].toLowerCase()}` : null;
}

export function hexARgb(hex: string): Rgb {
  const h = hex.replace("#", "");
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}

const recortar = (x: number) => Math.max(0, Math.min(255, Math.round(x)));
export function rgbAHex(rgb: Rgb): string {
  return `#${rgb.map((x) => recortar(x).toString(16).padStart(2, "0")).join("")}`;
}

const lin = (c: number) => {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
};
const delin = (c: number) => 255 * (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.max(0, c) ** (1 / 2.4) - 0.055);

function oklab(rgb: Rgb): Lab {
  const [r, g, b] = [lin(rgb[0]), lin(rgb[1]), lin(rgb[2])];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function deOklabLineal([L, a, b]: Lab): Lab {
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function deOklab(lab: Lab): Rgb {
  const [r, g, b] = deOklabLineal(lab);
  return [delin(r), delin(g), delin(b)];
}

const enGama = (lab: Lab) => deOklabLineal(lab).every((x) => x >= -0.002 && x <= 1.002);

/** Un color OKLCh dentro de la gama sRGB: baja el croma hasta que cabe. */
function deOklch(L: number, C: number, h: number): string {
  const r = (h * Math.PI) / 180;
  let c = C;
  while (c > 0 && !enGama([L, c * Math.cos(r), c * Math.sin(r)])) c -= 0.004;
  const cc = Math.max(0, c);
  return rgbAHex(deOklab([L, cc * Math.cos(r), cc * Math.sin(r)]));
}

function oklch(rgb: Rgb): [number, number, number] {
  const [L, a, b] = oklab(rgb);
  return [L, Math.hypot(a, b), ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360];
}

/** Luminosidad de OKLab, de 0 (negro) a 1 (blanco). */
export function luminosidad(hex: string): number {
  return oklab(hexARgb(hex))[0];
}

/** Distancia entre dos colores en OKLab, por 100 (una unidad es una diferencia apenas visible). */
function distancia(a: Rgb, b: Rgb): number {
  const p = oklab(a);
  const q = oklab(b);
  return 100 * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]);
}

/** El color entre `a` y `b` en la fracción `t`, interpolado en OKLab. */
export function interpolar(a: string, b: string, t: number): string {
  const p = oklab(hexARgb(a));
  const q = oklab(hexARgb(b));
  return rgbAHex(deOklab(p.map((x, i) => x + (q[i] - x) * t) as Lab));
}

/** `n` colores repartidos de punta a punta sobre las anclas, en OKLab. Con un solo color, el último ancla. */
export function rampa(anclas: readonly string[], n: number): string[] {
  if (n <= 0 || anclas.length === 0) return [];
  if (anclas.length === 1) return Array.from({ length: n }, () => anclas[0]);
  if (n === 1) return [anclas[anclas.length - 1]];
  const tramos = anclas.length - 1;
  return Array.from({ length: n }, (_, i) => {
    const t = (i / (n - 1)) * tramos;
    const j = Math.min(tramos - 1, Math.floor(t));
    return interpolar(anclas[j], anclas[j + 1], t - j);
  });
}

// --- Simulación ----------------------------------------------------------------------------------------------

export type VistaDeColor = "normal" | "deuteranopia" | "protanopia" | "tritanopia" | "grises";

/** En el orden en que se ofrecen, con el nombre del oficio. */
export const VISTAS_DE_COLOR: readonly (readonly [VistaDeColor, string])[] = [
  ["normal", "Normal"],
  ["deuteranopia", "Deuteranopía"],
  ["protanopia", "Protanopía"],
  ["tritanopia", "Tritanopía"],
  ["grises", "Escala de grises"],
];

type Matriz = readonly [readonly [number, number, number], readonly [number, number, number], readonly [number, number, number]];
const MATRICES: Readonly<Record<Exclude<VistaDeColor, "normal" | "grises">, Matriz>> = {
  deuteranopia: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  protanopia: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  tritanopia: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};

function simularRgb(rgb: Rgb, vista: VistaDeColor): Rgb {
  if (vista === "normal") return rgb;
  const l = [lin(rgb[0]), lin(rgb[1]), lin(rgb[2])] as const;
  if (vista === "grises") {
    const y = 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2];
    const v = delin(y);
    return [v, v, v];
  }
  const fila = (f: readonly [number, number, number]) => delin(Math.max(0, Math.min(1, f[0] * l[0] + f[1] * l[1] + f[2] * l[2])));
  const [m0, m1, m2] = MATRICES[vista];
  return [fila(m0), fila(m1), fila(m2)];
}

/** Cómo ve el color una persona con esa forma de daltonismo (o en escala de grises). */
export function simular(hex: string, vista: VistaDeColor): string {
  return vista === "normal" ? hex : rgbAHex(simularRgb(hexARgb(hex), vista));
}

/** ¿El texto encima va en tinta oscura? Desde una luminancia de 0.25, como las cifras de los bloques. */
export function esClaro(hex: string): boolean {
  const [r, g, b] = hexARgb(hex);
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.25;
}

export type PropiedadesDePaleta = { aptaParaDaltonismo: boolean; legibleEnGrises: boolean };

/** Qué garantiza una paleta para estos colores. Ordenada: solo cuentan los pares vecinos. */
export function propiedadesDePaleta(colores: readonly string[], ordenada: boolean): PropiedadesDePaleta {
  const rgb = colores.map(hexARgb);
  const pares: [Rgb, Rgb][] = ordenada
    ? rgb.slice(1).map((c, i) => [rgb[i], c])
    : rgb.flatMap((a, i) => rgb.slice(i + 1).map((b) => [a, b] as [Rgb, Rgb]));
  let minCvd = Infinity;
  let minL = Infinity;
  for (const [a, b] of pares) {
    for (const v of ["deuteranopia", "protanopia"] as const) minCvd = Math.min(minCvd, distancia(simularRgb(a, v), simularRgb(b, v)));
    minL = Math.min(minL, 100 * Math.abs(oklab(a)[0] - oklab(b)[0]));
  }
  return { aptaParaDaltonismo: minCvd >= 8, legibleEnGrises: minL >= 6 };
}

// --- Generador -----------------------------------------------------------------------------------------------

/** Una paleta que da `k` colores para una lista de `k` opciones. */
export type PaletaGenerada = { id: string; nombre: string; ordenada: boolean; muestras: (k: number) => string[] };

const ciclo = (colores: readonly string[], k: number) => Array.from({ length: Math.max(0, k) }, (_, i) => colores[i % colores.length]);

/** Gris cálido del centro de una paleta de dos polos (el `--pulso-nse-3` de los datos). */
const CENTRO_DE_DOS_POLOS = "#ece9e3";

/**
 * Las cuatro paletas que salen de un color base (prototipo, `generadas`): tintes y sombras de su tono, análoga (tonos
 * vecinos), complementaria (de su tono al opuesto, con centro gris) y categórica armónica (tonos repartidos por el
 * ángulo áureo).
 */
export function paletasDesdeColor(base: string): PaletaGenerada[] {
  const [L, C, h] = oklch(hexARgb(base));
  const c = Math.max(C, 0.06);
  const tintes = (k: number) => {
    const n = Math.max(k, 2);
    return Array.from({ length: k }, (_, i) => {
      const t = n === 1 ? 1 : i / (n - 1);
      return deOklch(0.93 - t * 0.62, c * (0.35 + Math.sin(t * Math.PI) * 0.75), h);
    });
  };
  const analoga = (k: number) => {
    const n = Math.max(k, 5);
    const todos = Array.from({ length: n }, (_, i) =>
      deOklch(Math.min(0.82, Math.max(0.42, L)) + (i % 2 ? 0.08 : -0.04), Math.min(c, 0.16), (h - 50 + (100 * i) / (n - 1) + 360) % 360),
    );
    return todos.slice(0, k);
  };
  const comp = [deOklch(0.45, Math.min(c, 0.14), h), CENTRO_DE_DOS_POLOS, deOklch(0.45, Math.min(c, 0.14), (h + 180) % 360)];
  const complementaria = (k: number) => {
    if (k % 2 === 1 || k < 2) return rampa(comp, k);
    // Con un número par de opciones no hay centro: cada polo se reparte su mitad sin llegar al gris.
    const m = k / 2;
    return [...rampa([comp[0], interpolar(comp[0], comp[1], 0.62)], m), ...rampa([interpolar(comp[1], comp[2], 0.38), comp[2]], m)];
  };
  const armonica = (k: number) => {
    const n = Math.max(k, 6);
    return Array.from({ length: n }, (_, i) => deOklch(i % 2 ? 0.72 : 0.52, Math.min(0.14, Math.max(0.09, c)), (h + i * 137.508) % 360)).slice(0, k);
  };
  return [
    { id: "tintes", nombre: "Tintes y sombras", ordenada: true, muestras: tintes },
    { id: "analoga", nombre: "Análoga", ordenada: false, muestras: analoga },
    { id: "complementaria", nombre: "Complementaria", ordenada: true, muestras: complementaria },
    { id: "armonica", nombre: "Categórica armónica", ordenada: false, muestras: armonica },
  ];
}

/** Las paletas que salen de los colores dominantes de una imagen (el primero es el más frecuente). */
export function paletasDesdeImagen(dominantes: readonly string[]): PaletaGenerada[] {
  if (!dominantes.length) return [];
  const [primero, segundo] = dominantes;
  const salida: PaletaGenerada[] = [
    { id: "imagen", nombre: "Colores de la imagen", ordenada: false, muestras: (k) => ciclo(dominantes, k) },
    { id: "imagen-rampa", nombre: "Rampa del color principal", ordenada: true, muestras: paletasDesdeColor(primero)[0].muestras },
  ];
  if (segundo) {
    salida.push({ id: "imagen-polos", nombre: "Entre los dos principales", ordenada: true, muestras: (k) => rampa([primero, CENTRO_DE_DOS_POLOS, segundo], k) });
  }
  return salida;
}

/**
 * Colores dominantes de una imagen: k-medias en OKLab sobre sus píxeles RGBA (una miniatura basta). Deja fuera los
 * transparentes y los casi blancos o casi negros (el fondo y el texto), y une los que casi no se distinguen.
 */
export function coloresDominantes(rgba: ArrayLike<number>, k = 6): string[] {
  const puntos: Lab[] = [];
  for (let i = 0; i + 3 < rgba.length; i += 4) {
    if (rgba[i + 3] < 128) continue;
    const lab = oklab([rgba[i], rgba[i + 1], rgba[i + 2]]);
    if (lab[0] > 0.96 || lab[0] < 0.08) continue;
    puntos.push(lab);
  }
  if (!puntos.length) return [];
  type Centro = [number, number, number, number];
  let centros: Centro[] = Array.from({ length: Math.min(k, puntos.length) }, (_, i) => {
    const p = puntos[Math.floor((i * puntos.length) / Math.min(k, puntos.length))];
    const c: Centro = [p[0], p[1], p[2], 0];
    return c;
  });
  for (let vuelta = 0; vuelta < 12; vuelta++) {
    const suma = centros.map(() => [0, 0, 0, 0]);
    for (const p of puntos) {
      let mejor = 0;
      let menor = Infinity;
      centros.forEach((c, j) => {
        const d = (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
        if (d < menor) {
          menor = d;
          mejor = j;
        }
      });
      suma[mejor][0] += p[0];
      suma[mejor][1] += p[1];
      suma[mejor][2] += p[2];
      suma[mejor][3] += 1;
    }
    centros = suma.map((s, j): Centro => (s[3] ? [s[0] / s[3], s[1] / s[3], s[2] / s[3], s[3]] : centros[j]));
  }
  const unicos: string[] = [];
  for (const c of [...centros].sort((a, b) => b[3] - a[3])) {
    const hex = rgbAHex(deOklab([c[0], c[1], c[2]]));
    if (!unicos.some((u) => distancia(hexARgb(u), hexARgb(hex)) < 6)) unicos.push(hex);
  }
  return unicos;
}

// --- Degradado -----------------------------------------------------------------------------------------------

export type Degradado = { desde: string; medio: string | null; hasta: string };

/** Los `k` pasos de un degradado, del primer color al último y por el del medio si lo tiene. */
export function pasosDelDegradado(d: Degradado, k: number): string[] {
  return rampa(d.medio ? [d.desde, d.medio, d.hasta] : [d.desde, d.hasta], k);
}
