// Los módulos que "Arma tu proyecto" sugiere según el tipo de estudio de la Ficha (decisión de Gonzalo del 2026-12-09,
// recorrido entre módulos, hallazgo H1: "Filtrar por el tipo").
//
// Cálculo de muestra solo se sugiere cuando el tipo le fija un modo (sin él, la muestra la entrega el cliente) y Hojas
// de ruta solo en un estudio territorial. Sin tipo declarado se sugieren todos. El "+" de la barra de módulos sigue
// ofreciendo los siete: filtrar es sugerir, no prohibir.

import type { PlannerModos } from "../../api/planner";
import type { ProsecnurModuleMeta } from "../../lib/modules";

export function modulosSugeridos<M extends Pick<ProsecnurModuleMeta, "slug">>(
  modulos: readonly M[],
  modos: PlannerModos | null | undefined,
): M[] {
  if (!modos || modos.perfiles.length === 0) return [...modulos];
  return modulos.filter((m) => {
    if (m.slug === "calc-muestra") return modos.calc.modo != null;
    if (m.slug === "hojas-ruta") return modos.hojasRuta.aplica;
    return true;
  });
}
