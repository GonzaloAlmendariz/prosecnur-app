/**
 * La meta por sexo y su base, de una sola fuente: `distribucion_sub` del
 * componente (facultad × sexo, con N de la población y n de la cuota).
 *
 * Las cuotas y la población no tienen por qué repartirse igual por sexo.
 * Con afijación proporcional coinciden; cuando cada facultad se dimensiona con
 * su propio margen, las facultades pequeñas pesan más en la muestra que en la
 * población y el peso de cada sexo se mueve con ellas. En hsvg2026: 55.9 % de
 * mujeres en las cuotas frente a 49.3 % en la población objetivo.
 */
import type { CalcMuestraComponente } from "../../../../api/client";
import { safeNumber } from "../../sharedCore";
import { etiquetaDeSexo } from "../shared/study";

export type MetaPorSexo = {
  mujeres: number;
  hombres: number;
  /** Mujeres sobre mujeres + hombres de las cuotas. */
  pctMujeresCuotas: number;
  /** Mujeres sobre mujeres + hombres de la población (N de los mismos subgrupos), o null sin N. */
  pctMujeresPoblacion: number | null;
  /** Cada facultad se dimensiona con su propio margen (no es afijación proporcional). */
  margenPropio: boolean;
};

export function metaPorSexo(comp: CalcMuestraComponente | null | undefined): MetaPorSexo | null {
  const subs = comp?.resultado?.distribucion_sub ?? [];
  let mujeres = 0;
  let hombres = 0;
  let nMujeres = 0;
  let nHombres = 0;
  for (const s of subs) {
    const sexo = etiquetaDeSexo(s.sub);
    if (sexo === "Mujeres") {
      mujeres += safeNumber(s.n);
      nMujeres += safeNumber(s.N);
    } else if (sexo === "Hombres") {
      hombres += safeNumber(s.n);
      nHombres += safeNumber(s.N);
    }
  }
  const total = mujeres + hombres;
  if (total <= 0) return null;
  const poblacion = nMujeres + nHombres;
  return {
    mujeres,
    hombres,
    pctMujeresCuotas: mujeres / total,
    pctMujeresPoblacion: poblacion > 0 ? nMujeres / poblacion : null,
    margenPropio: comp?.tecnica === "prob_estratificado_independiente",
  };
}
