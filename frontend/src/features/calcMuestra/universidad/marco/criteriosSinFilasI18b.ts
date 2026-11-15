/**
 * Criterios de la radiografía que no publican filas (estado `invalido`,
 * `sin_senal` o `no_aplica`) frente al bundle i18b.
 *
 * La acreditación del bundle (`accreditCalcMuestraCriteriosI18bInventory`)
 * exige que cada entrada del inventario tenga segmentos y que los gates de la
 * cascada y las anclas sean exactamente ese inventario. Un criterio sin filas
 * no tiene segmentos, pero el motor sí lo corre como paso de la cascada y sí le
 * publica anclas (con `match_level = incompatible`). Con uno solo así, el
 * bundle entero se invalidaba y Criterios del estudiante perdía el recorte paso
 * a paso. Medido en hsvg2026 reconstruido: `venue` (Aula asignada) inválido,
 * sin filas, con 17 anclas y su paso en la cascada.
 *
 * Que no tenga filas no dice que no recorte: la radiografía también publica 0
 * filas con estado `invalido` cuando falla la reconstrucción de un criterio
 * activo (calc_muestra_aulas_criterio_radiografia_aulas.R). Por eso:
 *
 * - Para acreditar, el criterio sin filas sale del inventario: su paso se
 *   cuenta sin gate y sus anclas no se cuentan. Los demás criterios se
 *   acreditan igual que siempre.
 * - En lo que se pinta, solo pasa a operativo (sin gate) si su paso no dejó
 *   fuera a nadie. Si recorta, conserva su gate y queda en `sinDetalle`: la
 *   pantalla lo dice como criterio que recorta y cuyo detalle no se pudo leer.
 */
import {
  accreditCalcMuestraCriteriosI18bInventory,
  type CalcMuestraCriteriosI18bBundle,
  type CalcMuestraCriteriosI18bInventoryEntry,
} from "../../../../api/calcMuestraCriteriosI18b";

export function criteriosSinFilas(
  radiografia: { criterios: ReadonlyArray<{ id: string; rows: readonly unknown[] }> } | null | undefined,
): Set<string> {
  return new Set((radiografia?.criterios ?? []).filter((e) => e.rows.length === 0).map((e) => e.id));
}

export type BundleI18bConSinFilas = CalcMuestraCriteriosI18bBundle & {
  /** Criterios sin filas en la radiografía cuyo paso sí dejó fuera cursos-horario. */
  sinDetalle: ReadonlySet<string>;
};

const VACIO: ReadonlySet<string> = new Set();

export function acreditarConCriteriosSinFilas(
  bundle: CalcMuestraCriteriosI18bBundle,
  sinFilas: ReadonlySet<string>,
  inventory: CalcMuestraCriteriosI18bInventoryEntry[],
  includedCh: number | null,
): BundleI18bConSinFilas {
  if (bundle.status !== "complete" || sinFilas.size === 0 || !bundle.cascade || !bundle.anchors) {
    return { ...accreditCalcMuestraCriteriosI18bInventory(bundle, inventory, includedCh), sinDetalle: VACIO };
  }
  const anchors = { ...bundle.anchors, rows: bundle.anchors.rows.filter((row) => !sinFilas.has(row.criterion_id)) };
  const paraAcreditar: CalcMuestraCriteriosI18bBundle = {
    ...bundle,
    anchors,
    cascade: {
      ...bundle.cascade,
      steps: bundle.cascade.steps.map((step) =>
        step.gate && sinFilas.has(step.criterion_id) ? { ...step, gate: false } : step,
      ),
    },
  };
  const acreditado = accreditCalcMuestraCriteriosI18bInventory(paraAcreditar, inventory, includedCh);
  if (acreditado.status !== "complete") return { ...acreditado, sinDetalle: VACIO };

  const sinDetalle = new Set<string>();
  const steps = bundle.cascade.steps.map((step) => {
    if (!step.gate || !sinFilas.has(step.criterion_id)) return step;
    if (step.total.excluded_ch > 0) {
      sinDetalle.add(step.criterion_id);
      return step;
    }
    return { ...step, gate: false };
  });
  return { ...acreditado, cascade: { ...bundle.cascade, steps }, anchors, sinDetalle };
}
