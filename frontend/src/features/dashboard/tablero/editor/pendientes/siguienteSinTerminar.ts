/**
 * El recorrido de los bloques sin terminar desde Diseño: los mismos que Publicación avisa (`loQueFalta`), en el orden de
 * las páginas y, dentro de cada una, en el orden de lectura (`ordenDeLectura`). "El siguiente" es el primero después
 * del bloque elegido; sin elegido, el primero desde el inicio de la página abierta. Al llegar al final vuelve al primero.
 *
 * Puro: sin React.
 */

import { loQueFalta } from "../../modelo/bloquesSinTerminar";
import { ordenDeLectura } from "../../modelo/rejilla";
import type { Tablero } from "../../modelo/tipos";

export type PendienteDelDiseno = { paginaId: string; bloqueId: string; falta: string };

/** Todos los bloques sin terminar del tablero, página por página y en orden de lectura. */
export function pendientesDelDiseno(tablero: Tablero): PendienteDelDiseno[] {
  return tablero.paginas.flatMap((pagina) =>
    ordenDeLectura(pagina.bloques).flatMap((b) => {
      const falta = loQueFalta(b);
      return falta ? [{ paginaId: pagina.id, bloqueId: b.id, falta }] : [];
    }),
  );
}

/**
 * El pendiente que sigue a `desde`: el bloque elegido (`bloqueId`) o, sin él, el inicio de la página abierta. `null`
 * si no hay ninguno.
 */
export function siguientePendiente(tablero: Tablero, desde: { paginaId: string; bloqueId: string | null }): PendienteDelDiseno | null {
  const lista = pendientesDelDiseno(tablero);
  if (!lista.length) return null;
  // Cada bloque en su lugar de lectura de todo el tablero, para saber qué viene después del elegido.
  const lugares = new Map<string, number>();
  let n = 0;
  const inicioDePagina = new Map<string, number>();
  for (const pagina of tablero.paginas) {
    inicioDePagina.set(pagina.id, n);
    for (const b of ordenDeLectura(pagina.bloques)) lugares.set(b.id, n++);
  }
  const lugar = (p: PendienteDelDiseno) => lugares.get(p.bloqueId) ?? 0;
  const elegido = desde.bloqueId !== null ? lugares.get(desde.bloqueId) : undefined;
  if (elegido !== undefined) return lista.find((p) => lugar(p) > elegido) ?? lista[0];
  const inicio = inicioDePagina.get(desde.paginaId) ?? 0;
  return lista.find((p) => lugar(p) >= inicio) ?? lista[0];
}
