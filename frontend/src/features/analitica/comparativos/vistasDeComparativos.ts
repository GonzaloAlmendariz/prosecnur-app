// Las vistas de Analítica › Comparativos (D6, ADR 0142): la serie de mediciones, las tablas multibase y la base panel.
// Cada estudio ofrece las que le corresponden: la serie y la base panel piden dos o más bases; las tablas multibase,
// la base integrada con llave de origen (fuera de bases hermanas independientes).

import { PANEL_BASE_PANEL, PANEL_TABLAS_MULTIBASE } from "../panelesAnalitica";

export type VistaDeComparativos = "serie" | "tablas" | "panel";

export const ROTULO_VISTA_COMPARATIVOS: Record<VistaDeComparativos, string> = {
  serie: "Serie",
  tablas: "Tablas multibase",
  panel: "Base panel",
};

export function vistasDisponibles({ serie, tablasMultibase }: { serie: boolean; tablasMultibase: boolean }): VistaDeComparativos[] {
  const out: VistaDeComparativos[] = [];
  if (serie) out.push("serie");
  if (tablasMultibase) out.push("tablas");
  if (serie) out.push("panel");
  return out;
}

/** La vista que pide la dirección, si el estudio la ofrece; si no, la primera que ofrece. */
export function vistaPedida(panel: string | null | undefined, disponibles: readonly VistaDeComparativos[]): VistaDeComparativos | null {
  const pedida: VistaDeComparativos = panel === PANEL_TABLAS_MULTIBASE.id ? "tablas" : panel === PANEL_BASE_PANEL.id ? "panel" : "serie";
  if (disponibles.includes(pedida)) return pedida;
  return disponibles[0] ?? null;
}
