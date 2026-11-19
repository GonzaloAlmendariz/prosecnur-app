// Piezas recién agregadas a la Estructura. La identidad es el código de la pieza (`name`), no su fila: insertar en
// medio renumera todas las que siguen, y con la fila como id se marcaría la última en vez de la nueva. Un renombre o
// un reorden no hacen crecer la lista (el código sale y entra, o el conjunto queda igual), así que no marcan nada.
import { useMemo } from "react";
import { useRecienAgregados } from "../../../components/useRecienAgregados";
import type { BuilderStructure } from "../types";

/** Códigos distintos de las piezas con código. Sin duplicados: el hook compara tamaños y un repetido lo desajustaría. */
export function codigosDeEstructura(structure: BuilderStructure | null): string[] {
  const vistos = new Set<string>();
  for (const nodo of structure?.outline ?? []) if (nodo.name) vistos.add(nodo.name);
  return [...vistos];
}

/** Códigos de las piezas que el usuario acaba de agregar al formulario abierto (`formularioId` reinicia la lectura). */
export function useRecienEnEstructura(structure: BuilderStructure | null, formularioId: string | null): ReadonlySet<string> {
  const codigos = useMemo(() => codigosDeEstructura(structure), [structure]);
  return useRecienAgregados(codigos, formularioId ?? "");
}
