/**
 * El recorrido de las sugerencias de buenas prácticas desde Diseño (`modelo/buenasPracticasTablero.ts`), como el de los
 * bloques sin terminar (`editor/pendientes/siguienteSinTerminar.ts`): solo las que llevan a un bloque, en el orden de
 * las páginas y de lectura. "La siguiente" es la primera después del bloque elegido; sin elegido, la primera desde el
 * inicio de la página abierta. Al llegar al final vuelve a la primera.
 *
 * Puro: sin React.
 */

import type { Practica } from "../../modelo/buenasPracticasTablero";
import { ordenDeLectura } from "../../modelo/rejilla";
import type { Tablero } from "../../modelo/tipos";

export type PracticaConBloque = Practica & { paginaId: string; bloqueId: string };

const conBloque = (p: Practica): p is PracticaConBloque => p.paginaId !== null && p.bloqueId !== null;

export function siguientePractica(tablero: Tablero, practicas: readonly Practica[], desde: { paginaId: string; bloqueId: string | null }): PracticaConBloque | null {
  const lugares = new Map<string, number>();
  const inicioDePagina = new Map<string, number>();
  let n = 0;
  for (const pagina of tablero.paginas) {
    inicioDePagina.set(pagina.id, n);
    for (const b of ordenDeLectura(pagina.bloques)) lugares.set(b.id, n++);
  }
  const lista = practicas.filter(conBloque).filter((p) => lugares.has(p.bloqueId)).sort((a, b) => (lugares.get(a.bloqueId) ?? 0) - (lugares.get(b.bloqueId) ?? 0));
  if (!lista.length) return null;
  const lugar = (p: PracticaConBloque) => lugares.get(p.bloqueId) ?? 0;
  const elegido = desde.bloqueId !== null ? lugares.get(desde.bloqueId) : undefined;
  if (elegido !== undefined) return lista.find((p) => lugar(p) > elegido) ?? lista[0];
  const inicio = inicioDePagina.get(desde.paginaId) ?? 0;
  return lista.find((p) => lugar(p) >= inicio) ?? lista[0];
}
