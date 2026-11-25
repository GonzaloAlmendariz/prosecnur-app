/**
 * La esfera de la app no tapa un texto ni un mando si hay cómo evitarlo. La colocación del prototipo
 * (`posicionDeLaEsfera.ts`, `colocarOAgrupar`) agrupa en "Más" hasta dejar cinco herramientas a la vista y, si ni así entran
 * sin tapar, las pone todas donde menos tapan. Sobre una tabla o un gráfico con muchos rótulos eso las abría encima de los
 * nombres de las filas (indicación del dueño del 2026-11-25). Aquí se sigue probando con menos a la vista (cuatro, tres y dos,
 * más "Más") en un solo arco: pocas herramientas en un lugar limpio antes que todas sobre el texto.
 *
 * Si ninguna entra limpia, la que menos mando y texto tapa. No cambia la colocación del prototipo: la llama.
 *
 * Archivo puro: lo prueba `colocarSinTapar.test.ts`.
 */

import { colocar, colocarOAgrupar, ROTULO_MAS, type Colocacion, type EntradaDeLaEsfera } from "./posicionDeLaEsfera";

/** Cuántas herramientas quedan a la vista, de más a menos, cuando las del prototipo no entran limpias. */
export const A_LA_VISTA_SIN_TAPAR = [4, 3, 2] as const;

/** ¿La colocación no se sale de su caja ni tapa un mando o un texto? */
export const limpia = (c: Pick<Colocacion, "puntaje">): boolean => c.puntaje.fuera < 1 && c.puntaje.control < 1;

export function colocarSinTapar(entrada: EntradaDeLaEsfera): Colocacion | null {
  const q = colocarOAgrupar(entrada);
  // La esfera de esquina abre los controles de la presentación sobre un velo: no esquiva el gráfico.
  if (!q || limpia(q) || entrada.esquina) return q;
  const n = entrada.items.length;
  let mejor = q;
  for (const v of A_LA_VISTA_SIN_TAPAR) {
    if (v >= Math.min(n - 1, q.visibles)) continue;
    const c = colocar({ ...entrada, maxAnillos: 1, items: entrada.items.slice(0, v).concat([{ rotulo: ROTULO_MAS }]) });
    if (!c) continue;
    const con = { ...c, visibles: v };
    if (limpia(con)) return con;
    const peor = (x: Colocacion) => x.puntaje.fuera * 1000 + x.puntaje.control;
    if (peor(con) < peor(mejor)) mejor = con;
  }
  return mejor;
}
