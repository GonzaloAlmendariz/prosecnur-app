/**
 * Lo que hace la biblioteca al elegir una pregunta o un bloque: arma el
 * bloque (`modelo/compatibles.ts`, `modelo/operaciones.ts`), lo agrega al final
 * de la página con su paso de deshacer y lo deja seleccionado para que el
 * inspector lo muestre.
 */

import { useSeleccionStore } from "../../estado/useSeleccionStore";
import { useTableroStore } from "../../estado/useTableroStore";
import { bloqueDePregunta } from "../../modelo/compatibles";
import { agregarBloque, bloqueNuevo } from "../../modelo/operaciones";
import type { Bloque, Tablero, TipoBloque, VariableDeFuente } from "../../modelo/tipos";

/** El bloque que crea una pregunta, con id nuevo y su título (puro, para probarlo sin store). */
export function bloqueParaPregunta(doc: Tablero, v: VariableDeFuente): Bloque {
  const { tipo, consulta, titulo } = bloqueDePregunta(v, doc.territorio?.variable ?? null);
  const b = bloqueNuevo(doc, tipo, consulta);
  return { ...b, aspecto: { titulo } };
}

function agregar(paginaId: string, crear: (doc: Tablero) => Bloque): string | null {
  const doc = useTableroStore.getState().documento;
  if (!doc) return null;
  const bloque = crear(doc);
  useTableroStore.getState().editar(agregarBloque(doc, paginaId, bloque));
  useSeleccionStore.getState().seleccionar(bloque.id);
  return bloque.id;
}

/** Añade la pregunta como bloque al final de la página. Devuelve el id del bloque nuevo. */
export function anadirPregunta(paginaId: string, v: VariableDeFuente): string | null {
  return agregar(paginaId, (doc) => bloqueParaPregunta(doc, v));
}

/** Añade un bloque vacío del tipo; la pregunta se elige después en el inspector. */
export function anadirBloque(paginaId: string, tipo: TipoBloque): string | null {
  return agregar(paginaId, (doc) => bloqueNuevo(doc, tipo, null));
}
