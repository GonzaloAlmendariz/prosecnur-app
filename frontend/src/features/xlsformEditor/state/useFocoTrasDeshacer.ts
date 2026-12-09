// La pieza abierta en una pestaña (Cálculos, Restricciones, Opciones…) se guarda por código en la dirección (`foco`).
// Si se deshace un cambio de código, el foco quedaba con el código nuevo, que ya no existe, y la pestaña abría otra
// pieza. Al pedir deshacer o rehacer se recuerda en qué fila estaba la pieza enfocada; si con el libro nuevo su código
// ya no existe, el foco pasa al código que tiene ahora esa fila.

import { useCallback, useLayoutEffect, useRef } from "react";
import type { BuilderStructure } from "../types";
import { filaDeCodigo } from "./useElegidaTrasDeshacer";

export function useFocoTrasDeshacer(
  structure: BuilderStructure | null,
  foco: string | null,
  fijarFoco: (codigo: string) => void,
): () => void {
  const pendiente = useRef<{ codigo: string; fila: number } | null>(null);
  const actual = useRef<{ codigo: string; fila: number } | null>(null);
  const fila = foco && structure ? filaDeCodigo(structure, foco) : null;
  actual.current = foco && fila != null ? { codigo: foco, fila } : null;
  useLayoutEffect(() => {
    const antes = pendiente.current;
    if (!antes || !structure) return;
    pendiente.current = null;
    if (filaDeCodigo(structure, antes.codigo) != null) return;
    const ahora = structure.byRow.get(antes.fila)?.name;
    if (ahora) fijarFoco(ahora);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- corre una vez por estructura nueva
  }, [structure]);
  return useCallback(() => {
    pendiente.current = actual.current;
    window.setTimeout(() => { pendiente.current = null; }, 0);
  }, []);
}
