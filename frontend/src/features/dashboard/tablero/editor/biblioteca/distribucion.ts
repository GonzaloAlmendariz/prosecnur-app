/**
 * La distribución de una pregunta para su tarjeta de la biblioteca (prototipo aprobado, `maquetas.js`,
 * `distribucion`): una tira apilada en las preguntas de una opción y de escala, y columnas ordenadas en las de varias
 * opciones. Se dibuja con las cifras que da el motor para todo el estudio; aquí no se calcula ninguna. Sin cifras
 * publicables no hay distribución: la tarjeta conserva su pista vacía.
 *
 * Archivo puro: sin React.
 */

import { formatoPorcentaje } from "../../modelo/formato";
import type { Resultado, TipoPregunta } from "../../modelo/tipos";

export type Tramo = { codigo: string | null; etiqueta: string; valor: number };

export type Distribucion = {
  forma: "tira" | "columnas";
  /** En la tira, en el orden del cuestionario; en las columnas, de mayor a menor. */
  tramos: Tramo[];
  /** Parte de la tira sin cifra publicada (opciones con pocos casos). Cero en las columnas. */
  resto: number;
  /** La opción con la cifra más alta, para decirla a quien no ve el dibujo. */
  mayor: Tramo;
};

/** Columnas que caben en la tarjeta de una pregunta de varias opciones. */
export const TOPE_DE_COLUMNAS = 8;

/** Las preguntas numéricas no tienen opciones que repartir. */
export function tieneDistribucion(tipo: TipoPregunta): boolean {
  return tipo !== "numerica";
}

export function distribucionDe(tipo: TipoPregunta, resultado: Resultado | null | undefined): Distribucion | null {
  if (!resultado || !tieneDistribucion(tipo) || resultado.base === null) return null;
  const tramos: Tramo[] = resultado.celdas
    .filter((c) => !c.segmento_codigo && c.estado === "publicable" && c.valor !== null && c.valor > 0)
    .map((c) => ({ codigo: c.codigo, etiqueta: c.etiqueta, valor: c.valor as number }));
  if (!tramos.length) return null;
  const mayor = tramos.reduce((a, b) => (b.valor > a.valor ? b : a));
  if (tipo === "multiple") {
    return { forma: "columnas", tramos: [...tramos].sort((a, b) => b.valor - a.valor).slice(0, TOPE_DE_COLUMNAS), resto: 0, mayor };
  }
  const suma = tramos.reduce((s, t) => s + t.valor, 0);
  return { forma: "tira", tramos, resto: suma < 0.995 ? Math.max(0, 1 - suma) : 0, mayor };
}

/** Texto alternativo de la distribución, para quien no ve el dibujo. */
export function textoDeDistribucion(d: Distribucion): string {
  return `Opción más elegida: ${d.mayor.etiqueta}, ${formatoPorcentaje(d.mayor.valor)}`;
}
