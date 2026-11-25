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
import { curva, estadoEn, mezclar, type Marca, type Pista, type Transicion } from "./partir";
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

/** La marca en la fracción `p` de su camino (para probar que una barra se curva hasta su arco). */
export const enElCamino = (a: Marca, b: Marca, p: number): Marca => mezclar(a, b, curva(p));
