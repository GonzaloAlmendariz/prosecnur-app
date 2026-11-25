/**
 * Geometría de los puntos y de la lista comparados en cualquier reparto `t` (0 gráfico, 1 ambos, 2 tabla), portada de
 * `tmp/revamp-comparar/js/dibujo-barras.js` (`D.puntos`, `D.lista`). Cada `t` da una lámina completa: las columnas de
 * la tabla se apagan antes de apretarse y lo comprimido (la leyenda, las cifras junto a sus puntos, la base bajo el
 * nombre) entra después, así que nunca se leen dos cosas montadas.
 *
 * Las medidas del prototipo están en unidades de lámina (`u`); aquí `u` es la veinteava parte de la letra del bloque
 * (el rótulo del prototipo mide 20 u), así que la geometría sigue a la letra de la página, de la escena y del
 * publicado. Todo en píxeles de la caja. No toca ninguna cifra: solo anchos, posiciones y tamaños de letra.
 *
 * Archivo puro: lo prueba `geometriaDelReparto.test.ts`.
 */

import { suave, type Imanes } from "./reparto";

const acotar = (x: number, a: number, b: number): number => Math.max(a, Math.min(b, x));
const entre = (a: number, b: number, q: number): number => a + (b - a) * q;

/** Una unidad de lámina en la celda real: la letra del bloque mide 20 u. */
export const unidadDeLetra = (letra: number): number => (letra > 0 ? letra / 20 : 0.65);

// --- Puntos --------------------------------------------------------------------------------------------------------

export type EntradaDePuntos = {
  /** Ancho de la caja de los puntos. */
  ancho: number;
  /** Una unidad de lámina (`unidadDeLetra`). */
  u: number;
  /** Columnas de la tabla: el Total y cada grupo. */
  columnas: number;
  /** Ancho, en una sola línea, del rótulo de fila más largo. */
  anchoDelRotulo: number;
  /** Ancho de la cifra más larga por cada píxel de letra (la cifra mide `emDeCifra * letra`). */
  emDeCifra: number;
  /** Reparto, de 0 a 2. */
  t: number;
  /** Ancho de la palabra más larga de los nombres de grupo, en la letra de la cabecera: la columna no la parte. */
  anchoDePalabra?: number;
};

export type GeometriaDePuntos = {
  t: number;
  /** Ancho de la columna de los rótulos de fila: el eje empieza ahí. */
  rotulo: number;
  /** Ancho del eje (sin el aire hasta la tabla). */
  eje: number;
  /** Ancho de la columna del eje con su aire: de donde empieza el eje a donde empieza la tabla. */
  columnaDelEje: number;
  /** Ancho de cada columna de la tabla (0 en Gráfico). */
  columna: number;
  /** Ancho de cada columna en Ambos: la cabecera se dibuja al menos así de ancha, para medir lo mismo en los tres. */
  columnaEnAmbos: number;
  /** Opacidad de la tabla y de la leyenda que la reemplaza en Gráfico. */
  opacidadDeTabla: number;
  opacidadDeLeyenda: number;
  /** Letra de las cifras de la tabla: crece hacia Tabla. Las cabeceras no cambian de letra, para que la fila no salte. */
  letraDeCifra: number;
  /** Letra de las cifras en Ambos (la de la cifra que entra primero al arrastrar). */
  letraDeCifraEnAmbos: number;
  /** Radio de los puntos. */
  radio: number;
  /** Marcas del eje: tres (0, la mitad y el techo) o, con un eje angosto, dos. */
  marcas: 2 | 3;
  /** El divisor y sus imanes, en x desde el borde izquierdo de la caja. */
  divisor: number;
  imanes: Imanes;
  /** Ancho del gráfico en Ambos, para el reparto inicial. */
  graficoEnAmbos: number;
  /** Dónde empieza la tabla. */
  inicioDeLaTabla: number;
};

/**
 * Lo que ocupa una cifra en su columna: la cifra termina a 0.32 del ancho pasado el centro (prototipo), así que a la
 * derecha quedan 0.18 de la columna; a la izquierda, un aire de 2 u.
 */
export const sitioDeLaCifra = (columna: number, u: number): number => columna * 0.82 - 2 * u;

/** La letra más chica de una cifra de la tabla, en px. */
export const LETRA_MINIMA = 11;

/** Letra de las cifras en Ambos: 19 u como mucho y lo que deje entrar la cifra más larga en su columna. */
function letraDeCifraEnAmbos(columna: number, u: number, emDeCifra: number): number {
  const cabe = emDeCifra > 0 ? sitioDeLaCifra(columna, u) / emDeCifra : 19 * u;
  // La columna de Ambos ya deja sitio a la letra mínima; solo si la caja no da para tanto, la que quepa (nunca cortada).
  return Math.max(1, Math.min(19 * u, cabe));
}

export function geometriaDePuntos({ ancho: W, u, columnas, anchoDelRotulo, emDeCifra, t: tPedida, anchoDePalabra = 0 }: EntradaDePuntos): GeometriaDePuntos {
  const t = acotar(tPedida, 0, 2);
  const ng = Math.max(1, columnas);
  const angosto = W < 700 * u;
  // La columna de Ambos del prototipo (de 58 a 88 u), y al menos lo que piden la cifra más larga en la letra mínima y la
  // palabra más larga de los nombres de grupo.
  const rotulo = Math.min(angosto ? 176 * u : 300 * u, W * 0.32, anchoDelRotulo + 24 * u);
  const deseada = Math.max(Math.min(88 * u, Math.max(58 * u, (W * 0.44) / ng)), (emDeCifra * LETRA_MINIMA + 2 * u) / 0.82, anchoDePalabra + 8);
  // Sin pasar de lo que deja el eje más angosto (40 u y su aire): la tabla nunca empuja la caja.
  const columnaEnAmbos = Math.max(1, Math.min(deseada, (W - rotulo - 68 * u) / ng));
  // Los tres imanes: el borde izquierdo de la tabla en Gráfico (fuera de la caja), Ambos y Tabla.
  const xG = W + 28 * u;
  const xA = W - columnaEnAmbos * ng;
  // Tabla: con muchas columnas, el gráfico es la tira del prototipo (130 u); con pocas, a lo sumo la mitad de su ancho
  // en Ambos, y cada columna gana al menos 20 u, para que Tabla nunca se vea igual que Ambos. Nunca bajo el eje mínimo.
  const tira = rotulo + 28 * u + 130 * u;
  const mitad = rotulo + (xA - rotulo) * 0.5;
  const minimo = rotulo + 68 * u;
  const xT = Math.min(xA, Math.max(minimo, Math.min(xA - ng * 20 * u, mitad, Math.max(tira, W - 132 * u * ng))));
  const xC = t <= 1 ? entre(xG, xA, t) : entre(xA, xT, t - 1);
  const columna = Math.max(0, (W - xC) / ng);
  const eje = Math.max(40 * u, Math.min(W - 8 * u, xC - 28 * u) - rotulo);
  // Las columnas se van antes de apretarse y lo comprimido entra después: nunca se leen a la vez.
  const opacidadDeTabla = columna >= columnaEnAmbos ? 1 : suave(columna, columnaEnAmbos * 0.82, columnaEnAmbos * 0.98);
  const opacidadDeLeyenda = 1 - suave(columna, columnaEnAmbos * 0.5, columnaEnAmbos * 0.78);
  const letraA = letraDeCifraEnAmbos(columnaEnAmbos, u, emDeCifra);
  const crece = Math.max(0, columna - columnaEnAmbos);
  // Hacia Gráfico, mientras la tabla se apaga, la letra cede con la columna: ninguna cifra visible queda cortada.
  const letraDeCifra =
    columna <= columnaEnAmbos
      ? Math.max(1, Math.min(letraA, emDeCifra > 0 ? sitioDeLaCifra(columna, u) / emDeCifra : letraA))
      : Math.min(24 * u, letraA + (crece / (44 * u)) * 5 * u);
  const r0 = 9.5 * u;
  const radio = eje < 200 * u ? Math.max(5 * u, r0 * acotar(0.6 + (0.4 * (eje - 120 * u)) / (80 * u), 0, 1)) : r0;
  return {
    t,
    rotulo,
    eje,
    columnaDelEje: Math.max(eje, Math.min(W, xC) - rotulo),
    columna,
    columnaEnAmbos,
    opacidadDeTabla,
    opacidadDeLeyenda,
    letraDeCifra,
    letraDeCifraEnAmbos: letraA,
    radio,
    marcas: eje < 190 * u ? 2 : 3,
    divisor: xC - 14 * u,
    imanes: [xG - 14 * u, xA - 14 * u, xT - 14 * u],
    graficoEnAmbos: xA - 28 * u - rotulo,
    inicioDeLaTabla: Math.min(W, xC),
  };
}

// --- Cifras junto a sus puntos (Gráfico) ------------------------------------------------------------------------------

export type PuntoDeFila = { j: number; x: number; desvio: number };
export type CifraJuntoAlPunto = { j: number; x: number; y: number };

export type EntradaDeCifrasJunto = {
  /** Los puntos de la fila: `x` en el eje, `desvio` en alto desde el centro de la fila (px). */
  puntos: readonly PuntoDeFila[];
  /** Posición de la raya del Total en el eje, o `null`. */
  total: number | null;
  radio: number;
  /** Alto de la fila. */
  paso: number;
  /** Letra de las cifras junto a los puntos. */
  letra: number;
  u: number;
  /** Ancho de la cifra del grupo `j`. */
  anchoDe: (j: number) => number;
  /** Desde dónde y hasta dónde puede ir una cifra, en x del eje. */
  desde: number;
  hasta: number;
};

/**
 * Con la tabla comprimida, la cifra va junto a su punto si ahí no pisa nada: la del menor a su izquierda, la del mayor
 * a su derecha y, si la fila deja alto, las demás arriba o abajo. Las que no caben se leen al señalar el punto.
 * Devuelve el centro de cada cifra puesta (x en el eje, y desde el centro de la fila).
 */
export function cifrasJuntoALosPuntos({ puntos, total, radio: r, paso, letra: tc, u, anchoDe, desde, hasta }: EntradaDeCifrasJunto): CifraJuntoAlPunto[] {
  if (paso < 36 * u) return [];
  const orden = [...puntos].sort((p, q) => p.x - q.x || p.j - q.j);
  const puestas: { x: number; y: number; w: number; h: number; j: number; cx: number; cy: number }[] = [];
  const pon = (q: PuntoDeFila, cy: number, lado: "i" | "d" | null): boolean => {
    const wd = anchoDe(q.j);
    const cx = lado === "i" ? q.x - r - 5 * u - wd / 2 : lado === "d" ? q.x + r + 5 * u + wd / 2 : q.x;
    const c = { x: cx - wd / 2, y: cy - tc / 2, w: wd, h: tc };
    if (c.x < desde || c.x + c.w > hasta) return false;
    if (puestas.some((z) => c.x < z.x + z.w + 5 * u && z.x < c.x + c.w + 5 * u && c.y < z.y + z.h && z.y < c.y + c.h)) return false;
    if (orden.some((z) => z.x + r + 1 > c.x && z.x - r - 1 < c.x + c.w && z.desvio + r + 1 > c.y && z.desvio - r - 1 < c.y + c.h)) return false;
    // Ni sobre la raya del Total (mide el punto más 5 u arriba y abajo), ni a su lado pegada a ella.
    const raya = r + 5 * u;
    if (total !== null && c.x < total + 2 * u && total - 2 * u < c.x + c.w && c.y < raya && -raya < c.y + c.h) return false;
    if (lado && total !== null && Math.abs(total - cx) < wd / 2 + 4 * u) return false;
    puestas.push({ ...c, j: q.j, cx, cy });
    return true;
  };
  const conAlto = paso >= 2 * (r + tc + 3 * u) - 4 * u;
  orden.forEach((q, z) => {
    if (z === 0 && pon(q, q.desvio, "i")) return;
    if (z === orden.length - 1 && pon(q, q.desvio, "d")) return;
    if (conAlto) {
      if (pon(q, -(r + 4 * u + tc / 2), null)) return;
      pon(q, r + 4 * u + tc / 2, null);
    }
  });
  return puestas.map((p) => ({ j: p.j, x: p.cx, y: p.cy }));
}

/**
 * Cuánto se aparta cada punto de su fila (de -1 a 1) en la medida en que se pisa con sus vecinos, con el radio en la
 * misma unidad que las posiciones; lo de `puntos.ts`, con el radio que de verdad tiene el punto en este reparto.
 */
export const radioEnElEje = (radio: number, eje: number): number => (eje > 0 ? radio / eje : 0);

// --- Lista ---------------------------------------------------------------------------------------------------------

export type EntradaDeLista = {
  ancho: number;
  u: number;
  /** Ancho, en una sola línea, del nombre de grupo más largo. */
  anchoDeNombres: number;
  /** Ancho de la base más larga ("444 casos"). */
  anchoDeBases: number;
  /**
   * Ancho de la cifra más larga en su letra de partida ("100.0 %"). La columna de la cifra no baja de ese ancho con la
   * letra que tenga en `t` (crece hacia Tabla): con un ancho fijo, en una caja angosta la cifra salía del bloque.
   */
  anchoDeCifras?: number;
  t: number;
};

export type GeometriaDeLista = {
  t: number;
  /** Columna de los nombres. */
  nombre: number;
  /** Columna de la base al lado (con su aire hasta la barra). */
  base: number;
  /** Ancho de la barra. */
  eje: number;
  /** Columna de la cifra. */
  cifra: number;
  /** Cuánto crecen la letra del nombre y la de la cifra (1 en Ambos y en Gráfico). */
  escalaDeNombre: number;
  escalaDeCifra: number;
  /** Opacidad de la base al lado y de la base bajo el nombre. */
  opacidadDeBaseAlLado: number;
  opacidadDeBaseAbajo: number;
  /** Cuánto sube el nombre para dejar la base debajo. */
  subeElNombre: number;
  /**
   * Hacia Tabla, cuánto se corre la base hacia su nombre: queda pegada a él y no queda aire entre el nombre y sus casos.
   */
  corrimientoDeBase: number;
  /** En Tabla y una caja ancha, lo que sobra después de la cifra: la tira va junto a la tabla, sin hueco entre ellas. */
  resto: number;
  divisor: number;
  imanes: Imanes;
};

export function geometriaDeLista({ ancho: W, u, anchoDeNombres, anchoDeBases, anchoDeCifras = 0, t: tPedida }: EntradaDeLista): GeometriaDeLista {
  const t = acotar(tPedida, 0, 2);
  const aG = Math.max(0, 1 - t);
  const aT = Math.max(0, t - 1);
  const angosto = W < 700 * u;
  const cifra = Math.max((angosto ? 92 : 98) * u + aT * (angosto ? 14 : 34) * u, anchoDeCifras * (1 + aT * 0.3) + 16 * u);
  const nombreA = Math.min(W * 0.34, anchoDeNombres + 18 * u);
  const wb = anchoDeBases + 8 * u;
  const x0A = nombreA + wb + 18 * u;
  // El imán de Tabla se mide con la columna de la cifra ya crecida: así el divisor va uno a uno entre imanes. La tira
  // empieza donde termina la tabla (los nombres con su letra crecida y su base); lo que sobra en una caja ancha queda
  // después de la cifra, no entre la tabla y la tira.
  const cifraEnTabla = Math.max((angosto ? 92 : 98) * u + (angosto ? 14 : 34) * u, anchoDeCifras * 1.3 + 16 * u);
  const tira = Math.min(220 * u, W * 0.26);
  const tablaEnTabla = anchoDeNombres * 1.15 + 18 * u + wb + 18 * u;
  const x0T = Math.max(x0A, Math.min(W - cifraEnTabla - tira, tablaEnTabla));
  const x0G = Math.max(nombreA, wb + 4 * u) + 12 * u;
  const x0 = aT > 0 ? entre(x0A, x0T, aT) : entre(x0A, x0G, aG);
  const nombre = aT > 0 ? x0 - wb - 18 * u : nombreA;
  const ejeLleno = Math.max(0, W - x0 - cifra);
  const ejeEnAmbos = Math.max(0, W - x0A - (angosto ? 92 : 98) * u);
  const eje = aT > 0 ? Math.min(ejeLleno, entre(ejeEnAmbos, tira, aT)) : ejeLleno;
  // La tabla de la lista son los nombres y la cifra; con Tabla, las letras crecen un poco.
  return {
    t,
    nombre,
    base: Math.max(0, x0 - nombre),
    eje,
    resto: Math.max(0, W - x0 - eje - cifra),
    cifra,
    escalaDeNombre: 1 + aT * 0.15,
    escalaDeCifra: 1 + aT * 0.3,
    opacidadDeBaseAlLado: 1 - suave(aG, 0, 0.3),
    opacidadDeBaseAbajo: suave(aG, 0.5, 0.9),
    subeElNombre: aG * 8.5 * u,
    corrimientoDeBase: aT * Math.max(0, x0 - 18 * u - (anchoDeNombres * (1 + aT * 0.15) + 18 * u + wb)),
    divisor: x0 - 9 * u,
    imanes: [x0G - 9 * u, x0A - 9 * u, x0T - 9 * u],
  };
}
