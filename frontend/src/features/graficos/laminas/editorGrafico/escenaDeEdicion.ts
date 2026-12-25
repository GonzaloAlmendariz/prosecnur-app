// La lámina de la mesa de edición es más chica que la del visor. Para que cada celda de la tabla tenga su barra a la
// vista, el dibujo se compone en un marco algo mayor y se reduce, lo justo para que entren todas las filas.

import type { DibujoMaqueta } from "../../../../api/graficosMaqueta";
import { escenaConcepto, type EntradaConcepto } from "../maqueta/concepto/escenaConcepto";
import type { Pieza } from "../maqueta/concepto/piezas";

/** Cuánto puede reducirse: a 1.5, la letra de 13 px se ve de 9. Más allá, solo si aún quedan filas fuera. */
const REDUCCIONES = [1, 1.12, 1.24, 1.36, 1.5, 1.7];
/** Varios bloques, o un radar con muchos ejes, en una lámina muy chica: se achican antes que montar un texto sobre otro. */
const REDUCCIONES_DENSO = [...REDUCCIONES, 2, 2.4];

/** Más barras que estas no se distinguen en la lámina reducida. */
const MAX_FILAS = 12;

/** Las filas que el dibujo dejó fuera: las cuenta su renglón "y N filas más". */
const filasFuera = (piezas: readonly Pieza[]): number =>
  piezas.reduce((n, p) => n + (p.tipo === "texto" ? Number(/^y (\d+) \S+ más/.exec(p.texto)?.[1] ?? 0) : 0), 0);

/** ¿Quedó algún texto a medias? Reducir un poco el dibujo lo completa. */
const conCortes = (piezas: readonly Pieza[]): boolean => piezas.some((p) => p.tipo === "texto" && p.texto.length > 1 && p.texto.endsWith("…"));
/** Por completar un texto se reduce hasta aquí; más, la letra ya no se lee. */
const REDUCCION_POR_TEXTO = 1.36, CORTE = 0.01;

/** ¿Los enunciados agrupan barras? Entonces necesitan su columna, que el dibujo solo pone desde 520 px. */
const conEnunciados = (d: DibujoMaqueta | null): boolean =>
  d?.forma === "escala" && new Set(d.filas.map((f) => f.tema)).size < d.filas.length && d.filas.some((f) => f.tema);

/** Alto por eje de un radar para que dos rótulos seguidos no se pisen. */
const ALTO_POR_EJE = 20;
const ejesDe = (d: DibujoMaqueta | null): number => (d?.forma === "radar" ? d.ejes.length : 0);
const densa = (d: DibujoMaqueta | null): boolean => d?.forma === "partes" || ejesDe(d) > 6;

export function escenaDeEdicion(e: EntradaConcepto): { piezas: Pieza[]; w: number; h: number } {
  const ancho = conEnunciados(e.dibujo) ? 522 : 0, alto = ejesDe(e.dibujo) * ALTO_POR_EJE;
  let mejor: { piezas: Pieza[]; w: number; h: number; falta: number } | null = null;
  for (const f of densa(e.dibujo) ? REDUCCIONES_DENSO : REDUCCIONES) {
    if (mejor && mejor.falta <= CORTE && f > REDUCCION_POR_TEXTO) break;
    const w = e.w * f, h = e.h * f;
    const piezas = escenaConcepto({ ...e, w, h, maxFilas: MAX_FILAS, llave: e.llave ? { ...e.llave, x: e.llave.x * f, y: e.llave.y * f } : e.llave });
    const falta = filasFuera(piezas) + (w < ancho ? 0.5 : 0) + (h < alto ? 1 - h / alto : 0) + (conCortes(piezas) ? CORTE : 0);
    if (!mejor || falta < mejor.falta) mejor = { piezas, w, h, falta };
    if (!falta) break;
  }
  return mejor as NonNullable<typeof mejor>;
}
