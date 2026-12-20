// El capítulo que se está leyendo en el mosaico (19-12): la columna de la Estructura lo marca mientras se recorre el
// cuerpo, como el índice de un documento largo. Es el último cuya cabecera ya entró en el tercio de arriba del cuerpo
// (ahí está la vista); arriba de todo manda el primero y al llegar al final, el último.

import { useEffect, useState, type RefObject } from "react";

/** Hasta dónde, medido desde arriba del cuerpo, una cabecera cuenta como la del capítulo que se lee. */
const TERCIO = 0.35;

/**
 * El índice de la fila que se lee. `tops` son las posiciones de las cabeceras relativas al borde de arriba del cuerpo,
 * en orden; `umbral`, hasta dónde cuenta una cabecera; `borde` dice si el cuerpo está arriba de todo o al final.
 */
export function filaQueSeLee(tops: readonly number[], umbral: number, borde: "inicio" | "final" | null = null): number {
  if (tops.length === 0) return -1;
  if (borde === "inicio") return 0;
  if (borde === "final") return tops.length - 1;
  let actual = 0;
  tops.forEach((top, i) => { if (top <= umbral) actual = i; });
  return actual;
}

export function useCapituloVisible(cuerpoRef: RefObject<HTMLElement | null>, ids: readonly string[]): string | null {
  const [actual, setActual] = useState<string | null>(ids[0] ?? null);
  const firma = ids.join("|");

  useEffect(() => {
    const cuerpo = cuerpoRef.current;
    const lista = firma ? firma.split("|") : [];
    if (!cuerpo) return undefined;
    let cuadro = 0;
    const medir = () => {
      cuadro = 0;
      const base = cuerpo.getBoundingClientRect().top;
      const filas = lista.map((id) => cuerpo.querySelector<HTMLElement>(`[data-vg-fila="${CSS.escape(id)}"]`));
      const tops = filas.map((el) => (el ? el.getBoundingClientRect().top - base : Number.POSITIVE_INFINITY));
      const borde = cuerpo.scrollTop <= 0 ? "inicio" : cuerpo.scrollHeight - cuerpo.scrollTop - cuerpo.clientHeight < 2 ? "final" : null;
      const i = filaQueSeLee(tops, cuerpo.clientHeight * TERCIO, borde);
      setActual(i >= 0 ? lista[i] : null);
    };
    const programar = () => { if (!cuadro) cuadro = requestAnimationFrame(medir); };
    medir();
    cuerpo.addEventListener("scroll", programar, { passive: true });
    window.addEventListener("resize", programar);
    return () => {
      cuerpo.removeEventListener("scroll", programar);
      window.removeEventListener("resize", programar);
      if (cuadro) cancelAnimationFrame(cuadro);
    };
    // `firma` resume `ids`: se vuelve a medir cuando cambian los capítulos, no en cada render.
  }, [cuerpoRef, firma]);

  return actual;
}
