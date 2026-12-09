// Deshacer o rehacer devuelve el libro anterior, pero la selección es un número de fila: si la pieza elegida se había
// movido, tras deshacer quedaba elegida la que ahora ocupa esa fila. El hook recuerda el código de la elegida al
// pedir deshacer o rehacer y, con la estructura nueva, vuelve a elegirla donde quedó.

import { useCallback, useLayoutEffect, useRef } from "react";
import { pedirFocoEnEstructura } from "../canvas/ficha/focoAlCrear";
import type { BuilderSelection, BuilderStructure } from "../types";

export function codigoElegido(structure: BuilderStructure | null, selection: BuilderSelection | null): string | null {
  if (selection?.kind !== "survey" || !structure) return null;
  return structure.byRow.get(selection.rowIndex)?.name || null;
}

/** Fila donde está ahora la pieza `codigo`, o null si ya no existe. */
export function filaDeCodigo(structure: BuilderStructure, codigo: string): number | null {
  for (const nodo of structure.byRow.values()) if (nodo.name === codigo) return nodo.rowIndex;
  return null;
}

export function useElegidaTrasDeshacer(
  structure: BuilderStructure | null,
  selection: BuilderSelection | null,
  setSelection: (s: BuilderSelection) => void,
): () => void {
  const pendiente = useRef<string | null>(null);
  const actual = useRef<string | null>(null);
  actual.current = codigoElegido(structure, selection);
  // Antes de pintar: la Estructura enfoca la fila elegida en el cuadro siguiente y debe verla ya corregida.
  useLayoutEffect(() => {
    const codigo = pendiente.current;
    if (!codigo || !structure) return;
    pendiente.current = null;
    const fila = filaDeCodigo(structure, codigo);
    if (fila != null && !(selection?.kind === "survey" && selection.rowIndex === fila)) {
      pedirFocoEnEstructura();
      setSelection({ kind: "survey", rowIndex: fila });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- corre una vez por estructura nueva
  }, [structure]);
  // Si no había nada que deshacer, la estructura no cambia y el efecto no corre: el pedido se descarta al terminar el
  // evento, para que la edición siguiente no devuelva la selección a esa pieza.
  return useCallback(() => {
    pendiente.current = actual.current;
    window.setTimeout(() => { pendiente.current = null; }, 0);
  }, []);
}
