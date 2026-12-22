// F5 de checklist-poblacion-y-filtro-2026-10-14: la maqueta dibuja la llave del recetario (p192–p194) entre los dos gráficos
// de una lámina con dependencia, como la lámina exportada: sale del gráfico del que depende y llega al dependiente.

import type { DibujoMaqueta } from "../../../../api/graficosMaqueta";
import { MAX_FILAS } from "./concepto/piezas";

type Rect = { x: number; y: number; w: number; h: number };

/** De las `n` filas del gráfico, las `k` primeras habilitan: el motor las pone arriba. */
export type FilasQueHabilitan = { k: number; n: number };

/** Las filas que habilitan en un gráfico de barras dibujado con sus cifras; sin él, o si no van todas arriba, la llave abarca el centro. */
export function filasQueHabilitan(dibujo: DibujoMaqueta | null | undefined, habilita: readonly string[]): FilasQueHabilitan | undefined {
  if (dibujo?.forma !== "barras" || dibujo.orientacion !== "barras" || dibujo.filas.length > MAX_FILAS) return undefined;
  const k = habilita.length;
  return k && dibujo.filas.slice(0, k).every((f) => habilita.includes(f.rotulo)) ? { k, n: dibujo.filas.length } : undefined;
}

/** El trazo de la llave en fracciones de la lámina: al costado si los gráficos van lado a lado; abajo si uno va sobre otro. */
export function trazoLlave(de: Rect, a: Rect, filas?: FilasQueHabilitan): string {
  if (a.x >= de.x + de.w - 0.001) {
    const xm = (de.x + de.w + a.x) / 2;
    const x0 = xm - 0.012; // Las filas van bajo la pregunta y sobre la nota (escenaConcepto).
    const y = (i: number) => de.y + de.h * (0.1 + 0.825 * ((i + 0.5) / (filas?.n ?? 1)));
    const y0 = filas ? y(0) : de.y + de.h * 0.3; const y1 = filas ? y(filas.k - 1) : de.y + de.h * 0.7; const ym = (y0 + y1) / 2;
    return `M ${x0} ${y0} H ${xm} V ${y1} H ${x0} M ${xm} ${ym} H ${xm + 0.012} V ${a.y + 0.02} H ${a.x - 0.006}`;
  }
  const ym = (de.y + de.h + a.y) / 2;
  const x0 = de.x + de.w * 0.1; const x1 = de.x + de.w * 0.6; const xm = (x0 + x1) / 2;
  return `M ${x0} ${ym - 0.015} V ${ym} H ${x1} V ${ym - 0.015} M ${xm} ${ym} V ${a.y + 0.02} H ${a.x}`;
}

export function LlaveDependencia({ de, a, filas }: { de: Rect; a: Rect; filas?: FilasQueHabilitan }) {
  return (
    <svg className="pulso-f6-maqueta-llave" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true" data-qa="maqueta-llave">
      <path d={trazoLlave(de, a, filas)} fill="none" stroke="currentColor" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
