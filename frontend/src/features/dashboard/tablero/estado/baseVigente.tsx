/**
 * La base en la que trabaja una zona de la pantalla (contrato E3, sección 15): en Diseño, la de la página
 * abierta; en el inspector de un bloque, la del bloque; en Datos, la elegida en su selector. Quien lee una
 * capa del documento (rótulos, excluidas, colores, agrupaciones, escalas, territorio) la lee de esta base.
 *
 * Sin proveedor (un estudio de una sola base, o un componente montado suelto) es la base predeterminada del
 * tablero.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";

import { basePredeterminada, capasDe, type CapasDeBase } from "../modelo/bases";
import type { Tablero } from "../modelo/tipos";
import { baseActivaDe, useTableroStore } from "./useTableroStore";

const BaseVigente = createContext<string | null>(null);

export function ProveedorDeBase({ base, children }: { base: string; children: ReactNode }) {
  return <BaseVigente.Provider value={base}>{children}</BaseVigente.Provider>;
}

export function useBaseVigente(tablero: Tablero): string {
  const propia = useContext(BaseVigente);
  const activa = useTableroStore(baseActivaDe);
  return propia ?? basePredeterminada(tablero, activa);
}

/** Las capas del documento en la base vigente. */
export function useCapasVigentes(tablero: Tablero): CapasDeBase {
  const base = useBaseVigente(tablero);
  return useMemo(() => capasDe(tablero, base), [tablero, base]);
}
