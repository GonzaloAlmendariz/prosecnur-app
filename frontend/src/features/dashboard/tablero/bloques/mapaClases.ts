/**
 * Clases de color y orden de la lista del mapa (2026-11-24, tras la prueba con un estudio real).
 *
 * - El color va por clases que separan, no por un degradado continuo: con un área muy alta (una capital con más de
 *   la mitad de la muestra) el degradado dejaba todas las demás del mismo tono. Las clases se cortan por cortes
 *   naturales (Fisher y Jenks: la partición que menos varía dentro de cada clase), hasta cinco: un área que se despega
 *   de las demás queda en su propia clase. Los cuantiles de la primera pasada juntaban un área de 33 casos con una de
 *   815. Con pocas cifras distintas, una clase por cifra. Cada clase se rotula con la menor y la mayor cifra que reúne:
 *   ningún corte inventado.
 * - Un cero va en su clase propia ("Sin casos" o "0 %"), nunca con la clase más baja.
 * - Un área con base pequeña no entra en las clases (su cifra no se compara con las demás): se dibuja con trama y
 *   en la lista va después de las de base suficiente, aunque su cifra sea más alta. Si el motor publica `umbral`,
 *   manda su marca `base_pequena`; en un resultado anterior se compara la base con el mínimo del documento.
 * - El orden de la lista es el del motor (`orden`) cuando llega; si no, se ordena aquí con la misma regla.
 * - Dos clases no se rotulan igual al redondear ("15.2 %" y "15.2 %"): se suma un decimal a todas hasta que se
 *   distingan (revisión metodológica del 2026-11-24, M11).
 *
 * Puro: sin React. Lo prueba `mapaClases.test.ts`.
 */

import { ESPACIO_PORCENTAJE, formatoCasos, formatoDecimal, formatoEntero, formatoPorcentaje } from "../modelo/formato";
import type { AreaDelResultado, TerritorioDelResultado } from "../modelo/tipos";
import { enCasos, valorDelArea, type MedidaDelMapa } from "./territorio";

/**
 * Una clase de color: las cifras que reúne (de la menor a la mayor) y su tono de la secuencia de datos (1 a 5). El
 * tono 0 es la clase de los ceros, sin color de dato.
 */
export type ClaseDelMapa = {
  desde: number;
  hasta: number;
  tono: number;
  /** Decimales con que se rotula la clase, en porcentaje y en promedio: los menos que distinguen a todas (M11). */
  decimales?: { porcentaje: number; promedio: number };
  /** En los casos, la última clase va abierta ("21 o más casos"): reúne todo conteo desde `desde`. */
  abierta?: boolean;
};

/** Decimales de partida de cada rótulo y el tope al sumar: más de cuatro ya no distinguen nada que importe leer. */
const DECIMALES_DE_PARTIDA = { porcentaje: 1, promedio: 2 } as const;
const TOPE_DE_DECIMALES = 4;

/**
 * Los menos decimales (desde `desde`) con que las clases se escriben distinto entre sí. Un rango cuyos extremos se
 * escriben igual con esos decimales no pide más: se rotula con una sola cifra ("32.4 %", no "32.35 % a 32.37 %"), con
 * los decimales de la lista del mismo bloque.
 */
function decimalesQueDistinguen(clases: readonly ClaseDelMapa[], escribir: (x: number, d: number) => string, desde: number): number {
  for (let d = desde; d < TOPE_DE_DECIMALES; d += 1) {
    const textos = clases.map((c) => (c.desde === c.hasta || escribir(c.desde, d) === escribir(c.hasta, d) ? escribir(c.hasta, d) : `${escribir(c.desde, d)}|${escribir(c.hasta, d)}`));
    const vecinas = clases.every((c, i) => i === 0 || escribir(clases[i - 1].hasta, d) !== escribir(c.desde, d) || clases[i - 1].hasta === c.desde);
    if (vecinas && new Set(textos).size === textos.length) return d;
  }
  return TOPE_DE_DECIMALES;
}

/** Las clases con los decimales que las distinguen al rotularlas. */
function conDecimales(clases: ClaseDelMapa[]): ClaseDelMapa[] {
  const conCifra = clases.filter((c) => !esClaseCero(c));
  const decimales = {
    porcentaje: decimalesQueDistinguen(conCifra, (x, d) => formatoPorcentaje(x, d), DECIMALES_DE_PARTIDA.porcentaje),
    promedio: decimalesQueDistinguen(conCifra, (x, d) => formatoDecimal(x, d), DECIMALES_DE_PARTIDA.promedio),
  };
  return clases.map((c) => ({ ...c, decimales }));
}

/**
 * Color de cada tono de clase, escrito entero para que el token se reconozca donde se usa. Va por la secuencia del
 * tablero (`--tb-seq-N`), que el tema oscuro invierte para que la clase más alta sea la más luminosa sobre su fondo
 * (`lector/publicado/tema.css`); en el tema claro no se define y queda la secuencia del tablero (`--pulso-tablero-seq-*`,
 * manual de estética, 3): la celeste de datos dejaba la clase baja casi blanca.
 */
const TONOS_CSS: Readonly<Record<number, string>> = {
  0: "var(--tb-superficie)",
  1: "var(--tb-seq-1, var(--pulso-tablero-seq-1))",
  2: "var(--tb-seq-2, var(--pulso-tablero-seq-2))",
  3: "var(--tb-seq-3, var(--pulso-tablero-seq-3))",
  4: "var(--tb-seq-4, var(--pulso-tablero-seq-4))",
  5: "var(--tb-seq-5, var(--pulso-tablero-seq-5))",
};
export const colorDeTono = (tono: number): string => TONOS_CSS[tono] ?? TONOS_CSS[4];

/** ¿Es la clase de los ceros? */
export const esClaseCero = (c: ClaseDelMapa): boolean => c.tono === 0;

/** Áreas de la lista que se ven sin desplegar; las demás van en "Otras (N)". */
export const PRIMERAS_DEL_MAPA = 10;

/** Tonos de la secuencia de datos (`--pulso-data-seq-1` a `-5`) repartidos entre `k` clases, del más claro al más oscuro. */
export function tonosDeClases(k: number): number[] {
  if (k <= 1) return [4];
  return Array.from({ length: k }, (_, i) => Math.round(1 + (i * 4) / (k - 1)));
}

/**
 * Cortes naturales de Fisher y Jenks sobre cifras distintas y ordenadas `x`, cada una con su peso `w` (cuántas áreas
 * la tienen): la partición en `k` clases que minimiza la suma de los cuadrados de las desviaciones dentro de cada clase.
 * Devuelve el índice donde empieza cada clase. Programación dinámica, `k` por `n` al cuadrado: con cientos de áreas,
 * instantáneo.
 */
export function cortesNaturales(x: readonly number[], w: readonly number[], k: number): number[] {
  const n = x.length;
  if (k <= 1 || n <= 1) return [0];
  if (k >= n) return x.map((_, i) => i);
  const sw = [0];
  const sx = [0];
  const sxx = [0];
  for (let i = 0; i < n; i += 1) {
    sw.push(sw[i] + w[i]);
    sx.push(sx[i] + w[i] * x[i]);
    sxx.push(sxx[i] + w[i] * x[i] * x[i]);
  }
  // Suma de cuadrados de x[i..j], ambos incluidos.
  const ssd = (i: number, j: number) => {
    const p = sw[j + 1] - sw[i];
    const s = sx[j + 1] - sx[i];
    return Math.max(0, sxx[j + 1] - sxx[i] - (s * s) / p);
  };
  // error[c][j]: lo mejor para x[0..j] en c + 1 clases; desde[c][j]: dónde empieza la última.
  const error: number[][] = [Array.from({ length: n }, (_, j) => ssd(0, j))];
  const desde: number[][] = [Array.from({ length: n }, () => 0)];
  for (let c = 1; c < k; c += 1) {
    const e: number[] = [];
    const d: number[] = [];
    for (let j = 0; j < n; j += 1) {
      let mejor = Infinity;
      let donde = j;
      for (let i = Math.max(1, c); i <= j; i += 1) {
        const v = error[c - 1][i - 1] + ssd(i, j);
        if (v < mejor) {
          mejor = v;
          donde = i;
        }
      }
      e.push(mejor);
      d.push(donde);
    }
    error.push(e);
    desde.push(d);
  }
  const inicios: number[] = [];
  let j = n - 1;
  for (let c = k - 1; c >= 0; c -= 1) {
    const i = c === 0 ? 0 : desde[c][j];
    inicios.unshift(i);
    j = i - 1;
  }
  return inicios;
}

/** Cuántas clases admite un mapa con `n` cifras: una por cada dos áreas, como mucho (con 4 áreas, 2 clases). */
export const clasesPorAreas = (n: number): number => Math.max(1, Math.ceil(n / 2));

/** Paso del rótulo de una cifra: un decimal del porcentaje (0.001 en proporción) o dos del promedio. */
const PASO: Readonly<Record<EscalaDeClases, number>> = { porcentaje: 0.001, promedio: 0.01 };

/** Cómo se rotulan las clases de una cifra: en porcentaje (con un decimal) o en promedio (con dos). */
export type EscalaDeClases = "porcentaje" | "promedio";

const alPaso = (x: number, paso: number) => Math.round(x / paso) * paso;

/**
 * Clases de una cifra como rangos legibles que se tocan (pedido del 2026-12-08, sobre la revisión M11): "1.0 % a 3.1 %",
 * "3.2 % a 6.0 %", "6.1 % a 8.8 %", con un decimal en porcentaje y dos en promedio. Cada clase empieza un paso después
 * del tope redondeado de la anterior, así ninguna se rotula con una sola cifra suelta salvo la primera, y ninguna cifra
 * cambia de clase (la decide su tope sin redondear, `claseDe`). Dos clases cuyos topes se escriben igual ("40.9 %" y
 * "40.9 %") se juntan en una: no hace falta un tercer decimal para distinguirlas. Los tonos se reparten de nuevo.
 */
export function enRangosDeCifra(clases: readonly ClaseDelMapa[], escala: EscalaDeClases): ClaseDelMapa[] {
  const paso = PASO[escala];
  const ceros = clases.filter(esClaseCero);
  const juntas: ClaseDelMapa[] = [];
  for (const c of clases.filter((x) => !esClaseCero(x))) {
    const previa = juntas[juntas.length - 1];
    if (previa && alPaso(c.hasta, paso) <= alPaso(previa.hasta, paso)) juntas[juntas.length - 1] = { ...previa, hasta: c.hasta };
    else juntas.push({ ...c });
  }
  const tonos = tonosDeClases(juntas.length);
  const decimales = { porcentaje: DECIMALES_DE_PARTIDA.porcentaje, promedio: DECIMALES_DE_PARTIDA.promedio };
  const rangos = juntas.map((c, i) => {
    const desde = i > 0 ? alPaso(juntas[i - 1].hasta, paso) + paso : c.desde;
    return { ...c, desde: Math.min(desde, c.hasta), tono: tonos[i], decimales };
  });
  return [...ceros.map((c) => ({ ...c, decimales })), ...rangos];
}

/**
 * Clases por cortes naturales: hasta `maximo` grupos de cifras parecidas, y un área que se despega va sola. Con menos
 * cifras distintas que clases, una clase por cifra, y nunca más de una clase por cada dos áreas (`clasesPorAreas`).
 * Cada clase dice la menor y la mayor cifra que reúne; con `escala`, se rotulan como rangos que se tocan
 * (`enRangosDeCifra`). Con `cero`, los ceros van aparte, en la clase de tono 0 (el promedio no la lleva: un promedio
 * de 0 es una cifra más).
 */
export function clasesDelMapa(valores: readonly number[], maximo = 5, cero = true, escala?: EscalaDeClases): ClaseDelMapa[] {
  const finitos = valores.filter((x) => Number.isFinite(x));
  const hayCero = cero && finitos.some((x) => x === 0);
  const v = (cero ? finitos.filter((x) => x !== 0) : finitos).slice().sort((a, b) => a - b);
  const delCero: ClaseDelMapa[] = hayCero ? [{ desde: 0, hasta: 0, tono: 0 }] : [];
  if (!v.length) return delCero;
  const distintos: number[] = [];
  const pesos: number[] = [];
  for (const x of v) {
    if (distintos.length && distintos[distintos.length - 1] === x) pesos[pesos.length - 1] += 1;
    else {
      distintos.push(x);
      pesos.push(1);
    }
  }
  const k = Math.max(1, Math.min(maximo, distintos.length, clasesPorAreas(v.length)));
  const inicios = cortesNaturales(distintos, pesos, k);
  const tonos = tonosDeClases(inicios.length);
  const naturales: ClaseDelMapa[] = [
    ...delCero,
    ...inicios.map((i, c) => ({ desde: distintos[i], hasta: distintos[(inicios[c + 1] ?? distintos.length) - 1], tono: tonos[c] })),
  ];
  return escala ? enRangosDeCifra(naturales, escala) : conDecimales(naturales);
}

/**
 * Clases de conteos como las escribe un cartógrafo (tercera pasada, 2026-11-25): rangos enteros que se tocan, "1 a 2",
 * "3 a 5", "6 a 20", y la última abierta, "21 o más". Cada clase empieza en el entero siguiente al tope de la anterior:
 * ningún conteo queda entre dos clases y ninguna cifra cambia de clase (la clase la decide su tope, `claseDe`). Con
 * conteos no enteros (casos ponderados) las clases quedan como llegan.
 */
export function enRangosDeCasos(clases: readonly ClaseDelMapa[]): ClaseDelMapa[] {
  if (!clases.every((c) => Number.isInteger(c.desde) && Number.isInteger(c.hasta))) return clases.slice();
  const conCifra = clases.filter((c) => !esClaseCero(c));
  return clases.map((c) => {
    if (esClaseCero(c)) return c;
    const i = conCifra.indexOf(c);
    const desde = i > 0 ? conCifra[i - 1].hasta + 1 : c.desde;
    const ultima = i === conCifra.length - 1;
    return { ...c, desde, ...(ultima && conCifra.length > 1 && desde < c.hasta ? { abierta: true } : {}) };
  });
}

/** Índice de la clase de una cifra, o `-1` si no cae en ninguna. */
export function claseDe(valor: number, clases: readonly ClaseDelMapa[]): number {
  return clases.findIndex((c) => valor <= c.hasta);
}

/** ¿El área tiene base pequeña para la cifra que se muestra? Con los casos de cada área no aplica. */
export function esBasePequena(a: AreaDelResultado, medida: MedidaDelMapa, t: TerritorioDelResultado, insuficiente: number): boolean {
  if (enCasos(medida, t, a) || t.cifra?.tipo === "cobertura") return false;
  if (valorDelArea(a, medida, t) === null) return false;
  // El motor publica con qué umbral marcó cada área (nulo en modo estricto): manda su marca.
  if (t.umbral !== undefined) return a.base_pequena;
  return a.base_pequena || (a.base !== null && a.base < insuficiente);
}

/**
 * Umbral de la base pequeña de un mapa: el que el motor usó al marcar las áreas (`cuentas.umbral_base_pequena`, también
 * en estricto); en un motor anterior, el del aviso (`territorio.umbral`) o, sin él, el mínimo del documento.
 */
export const umbralDeBasePequena = (t: TerritorioDelResultado, insuficiente: number): number => t.cuentas?.umbral_base_pequena ?? t.umbral ?? insuficiente;

/**
 * Orden de la lista del mapa y de las áreas ordenadas: primero las áreas con cifra y base suficiente, de mayor a
 * menor; después las de base pequeña, también de mayor a menor; al final las que no tienen cifra, en su orden.
 */
export function ordenDeLaLista(areas: readonly AreaDelResultado[], medida: MedidaDelMapa, t: TerritorioDelResultado, insuficiente: number): AreaDelResultado[] {
  const grupo = (a: AreaDelResultado) => (valorDelArea(a, medida, t) === null ? 2 : esBasePequena(a, medida, t, insuficiente) ? 1 : 0);
  // La cifra del bloque llega ordenada por el motor (`orden`); los casos de cada área se ordenan aquí. El orden del motor
  // vale mientras respete los grupos que dibuja la lista: un área de base pequeña nunca va antes que una de base
  // suficiente (R2, prueba con un estudio real del 2026-11-24). Si no los respeta, se ordena aquí.
  if (medida === "cifra" && areas.length && areas.every((a) => typeof a.orden === "number")) {
    const delMotor = areas.slice().sort((x, y) => (x.orden ?? 0) - (y.orden ?? 0));
    if (delMotor.every((a, i) => i === 0 || grupo(delMotor[i - 1]) <= grupo(a))) return delMotor;
  }
  // A igual cifra, el código del área (ubigeo), nunca su rótulo; las que no tienen cifra, en su orden.
  return areas
    .map((a, i) => ({ a, i, g: grupo(a), v: valorDelArea(a, medida, t) ?? 0 }))
    .sort((x, y) => x.g - y.g || (x.g === 2 ? x.i - y.i : y.v - x.v || porCodigo(x.a, y.a) || x.i - y.i))
    .map((x) => x.a);
}

/** Orden por el código del área (ubigeo) y, si coincide, por el código de la opción. */
function porCodigo(x: AreaDelResultado, y: AreaDelResultado): number {
  const a = `${x.ubigeo}|${x.codigo}`;
  const b = `${y.ubigeo}|${y.codigo}`;
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * Rango de una clase en palabras: "0.3 % a 0.8 %", "12 a 40 casos", "2.10 a 2.85"; una sola cifra si coinciden. La
 * clase de los ceros es "Sin casos" en los casos y en la cobertura (`sinCasosEnCero`) y "0 %" en un resultado.
 */
export function textoDeClase(c: ClaseDelMapa, casos: boolean, promedio: boolean, sinCasosEnCero = casos): string {
  if (esClaseCero(c)) return sinCasosEnCero ? "Sin casos" : promedio ? formatoDecimal(0, 2) : `0${ESPACIO_PORCENTAJE}%`;
  const d = c.decimales ?? DECIMALES_DE_PARTIDA;
  const f = (x: number) => (casos ? formatoEntero(x) : promedio ? formatoDecimal(x, d.promedio) : formatoPorcentaje(x, d.porcentaje));
  if (casos) return c.abierta ? `${f(c.desde)} o más casos` : c.desde === c.hasta ? formatoCasos(c.hasta) : `${f(c.desde)} a ${formatoCasos(c.hasta)}`;
  // Con los decimales del rótulo, un rango cuyos extremos se escriben igual lleva una sola cifra.
  return c.desde === c.hasta || f(c.desde) === f(c.hasta) ? f(c.hasta) : `${f(c.desde)} a ${f(c.hasta)}`;
}
