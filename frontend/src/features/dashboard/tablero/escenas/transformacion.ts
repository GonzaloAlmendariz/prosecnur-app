/**
 * Continuidad entre tipos de gráfico al pasar de una escena a otra (plan de recorridos, propuesta 4): cuando la escena
 * que sigue muestra la misma pregunta con el mismo filtro dibujada con otro tipo (de barras a dona, de barras a una
 * apilada, y la vuelta), cada marca se transforma en la suya en lugar de que un gráfico salga y el otro entre. La barra
 * "Propia 55.7 %" se curva hasta ser su arco (`partir.ts`, `mezclar`, que mezcla los contornos de dos clases).
 *
 * - Se empareja el lugar que sale con el que llega por lo que dibujan (pregunta, medida, filtro y base), nunca por su
 *   posición en la escena (`paresQueSeTransforman`).
 * - Las marcas se emparejan por el código de su respuesta: si alguna no lo dice o los dos dibujos no tienen las mismas
 *   respuestas, no hay transformación y la escena viaja como siempre (`emparejadasPorCodigo`).
 *
 * Archivo puro: lo prueba `transformacion.test.ts`. En pantalla lo corre `transformarEntreEscenas.ts`.
 */

import type { EntradaResuelta } from "./entradas";
import { con, curva, estadoEn, mezclar, type Cuadro, type Marca, type Pista, type Transicion } from "./partir";
import { bloque as arcoRecogido, centro } from "./partirEntre";
import { duracionAlComparar } from "./movimientoDelRecorrido";

/** Lo que dura la transformación: el de dos tiempos al comparar (640 ms con el ritmo de 520). */
export const DURACION_DE_LA_TRANSFORMACION_MS = duracionAlComparar("dosTiempos");

/** Tipos cuyas marcas se leen con el código de su respuesta (`lecturaDelDibujo.ts`): barras, dona y la apilada de una pregunta. */
const TRANSFORMABLES = new Set(["barras", "multiple", "dona", "escala"]);

/**
 * Lo que dibuja una entrada, para emparejarla con otra de la escena vecina: pregunta, medida, filtro (en un orden fijo),
 * filtro y base de su página y de su consulta. `null` si no se transforma: comparada, en forma de cifra, un tramo, otro
 * tipo o una consulta de varias preguntas o con cruce.
 */
export function firmaDelDato(x: Pick<EntradaResuelta, "comparado" | "vista" | "filtro" | "pagina" | "entrada" | "tramo">): string | null {
  const b = x.vista;
  const q = b?.consulta;
  if (!b || !q || x.comparado || x.entrada.forma !== null || x.tramo !== null || !TRANSFORMABLES.has(b.tipo)) return null;
  if (q.variables.length !== 1 || q.cruce !== null || (q.medida !== "frecuencia" && q.medida !== "multiple")) return null;
  const filtro = [...x.filtro].sort((a, c) => a.variable.localeCompare(c.variable) || a.codigo.localeCompare(c.codigo)).map((f) => `${f.variable}=${f.codigo}`);
  return JSON.stringify([q.variables[0], q.medida, filtro, q.filtro ?? null, q.base_datos ?? null, x.pagina?.filtro ?? null, x.pagina?.base_datos ?? null]);
}

/** Un lugar que sale y el que llega con lo mismo dibujado de otro modo. */
export type ParDeTransformacion = { de: string; a: string };

/**
 * Los pares que se transforman: un lugar que solo está en la escena anterior y uno que solo está en la nueva, con la misma
 * firma. Cada lugar entra en un par como mucho, el primero en el orden de la escena.
 */
export function paresQueSeTransforman(antes: readonly EntradaResuelta[], ahora: readonly EntradaResuelta[]): ParDeTransformacion[] {
  const siguen = new Set(ahora.map((x) => x.clave));
  const estaban = new Set(antes.map((x) => x.clave));
  const salen = antes.filter((x) => !siguen.has(x.clave));
  const usados = new Set<string>();
  const pares: ParDeTransformacion[] = [];
  for (const y of ahora) {
    if (estaban.has(y.clave)) continue;
    const firma = firmaDelDato(y);
    if (firma === null) continue;
    const x = salen.find((s) => !usados.has(s.clave) && firmaDelDato(s) === firma);
    if (!x) continue;
    usados.add(x.clave);
    pares.push({ de: x.clave, a: y.clave });
  }
  return pares;
}

/** Los códigos de respuesta de las marcas de un dibujo sin comparar, o `null` si alguna no dice el suyo. */
function codigosDe(L: readonly Marca[]): Set<string> | null {
  const out = new Set<string>();
  for (const m of L) {
    if (m.rol !== "total" || m.oc === undefined || m.k !== `o:${m.oc}|t`) return null;
    out.add(m.oc);
  }
  return out;
}

/** ¿Los dos dibujos tienen las mismas respuestas, cada marca con su código? */
export function emparejadasPorCodigo(A: readonly Marca[], B: readonly Marca[]): boolean {
  const a = codigosDe(A);
  const b = codigosDe(B);
  if (!a || !b || !a.size || a.size !== b.size) return false;
  return [...a].every((c) => b.has(c));
}

/** La marca corrida `dx`, `dy` (de la caja de un lugar a la de otro). */
export function desplazada(m: Marca, dx: number, dy: number): Marca {
  return { ...m, x: m.x + dx, y: m.y + dy, cx: m.cx + dx, cy: m.cy + dy, ...(m.pts ? { pts: m.pts.map((v, i) => v + (i % 2 ? dy : dx)) } : {}) };
}

/**
 * La transformación de las marcas de `A` (el dibujo que sale, ya en el marco del que llega) a las de `B`: cada una a la
 * de su misma clave, en una sola curva. Una barra que pasa a arco se curva (`mezclar`). Las que no tienen pareja (no
 * debería haber: se comprobó antes) se apagan o entran en la segunda mitad.
 */
export function transformacionEntreTipos(A: readonly Marca[], B: readonly Marca[], dur = DURACION_DE_LA_TRANSFORMACION_MS): Transicion {
  const b = new Map(B.map((m) => [m.k, m]));
  const pistas: Pista[] = [];
  for (const m of A) {
    const destino = b.get(m.k);
    if (destino) pistas.push({ k: m.k, z: 2, kf: [{ t: 0, m }, { t: dur, m: destino }] });
    else pistas.push({ k: `${m.k}~`, z: 1, lineal: true, fundida: true, kf: [{ t: 0, m }, { t: dur / 2, m: { ...m, op: 0 } }] });
  }
  const deA = new Set(A.map((m) => m.k));
  for (const m of B) if (!deA.has(m.k)) pistas.push({ k: m.k, z: 3, lineal: true, fundida: true, kf: [{ t: dur / 2, m: { ...m, op: 0 } }, { t: dur, m }] });
  return {
    dur,
    pistas,
    cuadro(t) {
      const out: Marca[] = [];
      for (const p of pistas) {
        const m = estadoEn(p, t);
        if (m && m.op > 0.004) out.push(m);
      }
      return out;
    },
  };
}

// --- Metamorfosis por capacidad ------------------------------------------------------------------------------

/**
 * Cuando el tipo que se dibuja cambia porque un límite lo exige (una dona que pasa de 4 a 9 opciones se dibuja en barras,
 * `modelo/capacidadDeTipos.ts`), el gráfico se transforma en lugar de cambiar de golpe: cada arco se curva hasta ser la
 * barra de su misma respuesta. A diferencia del cambio entre escenas, aquí los dos dibujos no tienen por qué traer las
 * mismas respuestas: la que solo está en el de antes sale y la que solo está en el nuevo entra, cada una con un fundido
 * corto en su sitio. El arco no se curva hasta su barra mezclando contornos (de lado del anillo, el contorno mezclado se
 * cruza): sigue los cuadros del prototipo (`deArcoABarra`). Nada gira ni rebota; con movimiento reducido, quien dibuja
 * usa el fundido (`usePartida.ts`).
 */

/** Las respuestas de cada dibujo por su código: las que siguen (están en los dos), las que salen y las que entran. */
export type EmparejoPorCodigo = { siguen: string[]; salen: string[]; entran: string[] };

/**
 * El emparejo de dos dibujos por el código de cada respuesta, nunca por su posición. `null` si alguna marca no dice su
 * código (una tabla, un radar, los tramos de una apilada sin código) o si no tienen ninguna respuesta en común: entonces
 * no hay de qué transformarse y el dibujo nuevo entra con el fundido.
 */
export function emparejoPorCodigo(A: readonly Marca[], B: readonly Marca[]): EmparejoPorCodigo | null {
  const a = codigosDe(A);
  const b = codigosDe(B);
  if (!a || !b || !a.size || !b.size) return null;
  const siguen = [...a].filter((c) => b.has(c));
  if (!siguen.length) return null;
  return { siguen, salen: [...a].filter((c) => !b.has(c)), entran: [...b].filter((c) => !a.has(c)) };
}

/** Lo que tarda en apagarse, en su sitio, la respuesta que no está en el dibujo nuevo (la misma salida de `partir.ts`). */
export const SALIDA_DE_UNA_RESPUESTA_MS = 140;
/** La respuesta nueva se enciende en su sitio entre estos dos instantes antes del final (prototipo, `entra(P, m, G - 220, G - 60, G)`). */
export const ENTRADA_DE_UNA_RESPUESTA_MS = { desde: 220, hasta: 60 } as const;
/**
 * Cuándo entran los textos del dibujo nuevo (rótulos, cifras, pistas de las barras), en fracciones de la duración: cuando
 * las barras ya llegaron a su largo y bajan a su fila. Más tarde, el gráfico pasaría casi entero sin nombres.
 */
export const TEXTOS_EN_LA_METAMORFOSIS = { desde: 0.62, hasta: 0.9 } as const;

const VUELTA = Math.PI * 2;

/**
 * De arco a barra (prototipo de comparar, `directa.js`, `aBarraKf`; la que el dueño del producto eligió): el arco se recoge
 * sobre su propia curva hasta un bloque corto (16 %), pasa a ser una barra en su fila junto al anillo con el largo de su
 * arco (36 %), se estira hasta su largo (55 %) y baja a su fila (70 %). Nada gira: la marca cambia de forma en su sitio y
 * después solo se desplaza. `y` es el centro de su fila junto al anillo.
 */
export function deArcoABarra(arco: Marca, barra: Marca, y: number, D: number): Cuadro[] {
  const id: Partial<Marca> = { k: barra.k, rol: barra.rol, oc: barra.oc };
  const alto = barra.h;
  const largo = Math.max(16, (arco.r1 * 2 * (arco.a1 - arco.a0)) / VUELTA);
  const junto = con(barra, { x: arco.cx - arco.r1 * 0.9, y: y - alto / 2, w: largo, r: Math.min(4, alto / 2) });
  const estirada = con(barra, { y: y - alto / 2 });
  return [
    { t: 0, m: con(arco, id) },
    { t: D * 0.16, m: con(arcoRecogido(arco) ?? arco, id) },
    { t: D * 0.36, m: junto },
    { t: D * 0.55, m: estirada },
    { t: D * 0.7, m: barra },
    { t: D, m: barra },
  ];
}

/** El camino inverso, de barra a arco: los mismos cuadros al revés. */
const deBarraAArco = (barra: Marca, arco: Marca, y: number, D: number): Cuadro[] =>
  deArcoABarra(arco, { ...barra, k: arco.k, oc: arco.oc }, y, D)
    .map(({ t, m }) => ({ t: D - t, m: { ...m, k: arco.k } }))
    .reverse();

/**
 * El centro de la fila de cada arco junto al anillo, centradas en el anillo y en el orden de las barras de llegada: así,
 * al bajar a su fila, ninguna barra cruza a otra. (En el prototipo las barras llegaban a una sola fila apilada y el orden
 * era el del anillo de arriba abajo; con una fila por respuesta, ese orden las hacía cruzarse.)
 */
function filasJuntoAlAnillo(pares: readonly (readonly [Marca, Marca])[]): Map<string, number> {
  const L = [...pares].sort(([, a], [, b]) => a.y - b.y || centro(a)[1] - centro(b)[1]);
  const alto = L[0]?.[1].h ?? 0;
  const paso = alto + Math.max(8, alto * 0.35);
  const cy = L[0]?.[0].cy ?? 0;
  return new Map(L.map(([arco], q) => [arco.k, cy + (q - (L.length - 1) / 2) * paso]));
}

/**
 * La metamorfosis de las marcas de `A` (el dibujo de antes, en el marco del lugar) a las de `B`: cada una a la de su mismo
 * código. Un arco que pasa a barra (y la vuelta) sigue `deArcoABarra`; dos marcas de la misma clase van directo, en una
 * sola curva. Las que salen se apagan en su sitio en `SALIDA_DE_UNA_RESPUESTA_MS`; las que entran se encienden en el suyo
 * al final. `null` si no hay emparejo.
 */
export function metamorfosis(A: readonly Marca[], B: readonly Marca[], dur = DURACION_DE_LA_TRANSFORMACION_MS): Transicion | null {
  if (!emparejoPorCodigo(A, B)) return null;
  const b = new Map(B.map((m) => [m.k, m]));
  const pares = A.flatMap((m) => {
    const destino = b.get(m.k);
    return destino ? [[m, destino] as const] : [];
  });
  // Las filas junto al anillo, de los arcos que pasan a barra (al ir) o de los que llegan desde una (al volver).
  const ida = pares.filter(([x, y]) => x.f === "arc" && y.f === "rect");
  const vuelta = pares.filter(([x, y]) => x.f === "rect" && y.f === "arc");
  const filasIda = filasJuntoAlAnillo(ida);
  const filasVuelta = filasJuntoAlAnillo(vuelta.map(([barra, arco]) => [arco, barra] as const));
  const pistas: Pista[] = [];
  for (const [m, destino] of pares) {
    const yIda = filasIda.get(m.k);
    const yVuelta = filasVuelta.get(destino.k);
    if (yIda !== undefined) pistas.push({ k: m.k, z: 2, suave: true, kf: deArcoABarra(m, destino, yIda, dur) });
    else if (yVuelta !== undefined) pistas.push({ k: m.k, z: 2, suave: true, kf: deBarraAArco(m, destino, yVuelta, dur) });
    else pistas.push({ k: m.k, z: 2, kf: [{ t: 0, m }, { t: dur, m: destino }] });
  }
  for (const m of A) if (!b.has(m.k)) pistas.push({ k: `${m.k}~`, z: 1, lineal: true, fundida: true, kf: [{ t: 0, m }, { t: SALIDA_DE_UNA_RESPUESTA_MS, m: { ...m, op: 0 } }] });
  const deA = new Set(A.map((m) => m.k));
  const ini = Math.max(0, dur - ENTRADA_DE_UNA_RESPUESTA_MS.desde);
  const fin = Math.max(ini, dur - ENTRADA_DE_UNA_RESPUESTA_MS.hasta);
  for (const m of B) if (!deA.has(m.k)) pistas.push({ k: m.k, z: 2, lineal: true, fundida: true, kf: [{ t: ini, m: { ...m, op: 0 } }, { t: fin, m }, { t: dur, m }] });
  return {
    dur,
    pistas,
    cuadro(t) {
      const out: Marca[] = [];
      for (const p of pistas) {
        const m = estadoEn(p, t);
        if (m && m.op > 0.004) out.push(m);
      }
      return out;
    },
  };
}

/** La marca en la fracción `p` de su camino (para probar que una barra se curva hasta su arco). */
export const enElCamino = (a: Marca, b: Marca, p: number): Marca => mezclar(a, b, curva(p));
