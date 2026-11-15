/**
 * QA final de aulas, ítem 1 (segunda causa): un criterio de la radiografía sin
 * filas invalidaba el bundle i18b entero.
 *
 * Con la cascada ya sin el paso `manual_excluded` repetido, Criterios del
 * estudiante seguía diciendo "No se pudo leer el detalle de los criterios":
 * `venue` (Aula asignada) llega inválido y sin filas, pero el motor lo corre
 * como paso de la cascada y le publica anclas. La acreditación exige
 * segmentos para cada criterio del inventario.
 *
 * Ronda 2: sin filas no significa que no recorte (la radiografía también
 * publica 0 filas cuando falla la reconstrucción de un criterio activo). Solo
 * pasa a operativo el que no dejó fuera a nadie; el que recorta conserva su
 * gate y queda marcado como "sin detalle".
 */
import { describe, expect, it } from "vitest";
import {
  accreditCalcMuestraCriteriosI18bInventory,
  type CalcMuestraCriteriosI18bBundle,
  type CalcMuestraCriteriosI18bInventoryEntry,
} from "../../../../../api/calcMuestraCriteriosI18b";
import { acreditarConCriteriosSinFilas, criteriosSinFilas } from "../criteriosSinFilasI18b";

const cuenta = (before: number, after: number) => ({ before_ch: before, after_ch: after, excluded_ch: before - after });
const paso = (order: number, id: string, gate: boolean, before: number, after: number) => ({
  order, criterion_id: id, card_id: id, label: id, scope: "aula", gate, applies: true, status: "aplicado",
  faculties: [{ faculty_key: "f1", label: "F1", ...cuenta(before, after) }], total: cuenta(before, after),
});
const ancla = (id: string) => ({ criterion_id: id, card_id: id, faculty_key: "f1", faculty_dimension: "curso_horario_efectiva" });

function bundle(venueAntes: number, venueDespues: number): CalcMuestraCriteriosI18bBundle {
  return {
    status: "complete",
    invalid: [],
    totals: { rows: [{ criterion_id: "modality", card_id: "modality", segment_key: "presencial", segment_kind: "categoria" }] },
    cascade: {
      steps: [
        paso(1, "modality", true, 10, venueAntes),
        paso(2, "venue", true, venueAntes, venueDespues),
        paso(3, "manual_excluded", false, venueDespues, 7),
      ],
    },
    anchors: { faculty_dimensions: ["curso_horario_efectiva"], rows: [ancla("modality"), ancla("venue")] },
  } as unknown as CalcMuestraCriteriosI18bBundle;
}

const radiografia = { criterios: [{ id: "modality", rows: [{}] }, { id: "venue", rows: [] }] };
const inventario: CalcMuestraCriteriosI18bInventoryEntry[] = [{
  criterion_id: "modality", card_id: "modality", faculty_dimension: "curso_horario_efectiva",
  faculty_keys: ["f1"], segments: [{ segment_key: "presencial", segment_kind: "categoria" }],
}];
const sin = criteriosSinFilas(radiografia);

describe("criterios sin filas en el bundle i18b", () => {
  it("sin ajuste, el criterio sin filas invalida el bundle", () => {
    expect(accreditCalcMuestraCriteriosI18bInventory(bundle(8, 8), inventario, 7).status).toBe("invalid");
  });

  it("si no recorta, se acredita y su paso queda operativo", () => {
    expect([...sin]).toEqual(["venue"]);
    const r = acreditarConCriteriosSinFilas(bundle(8, 8), sin, inventario, 7);
    expect(r.status).toBe("complete");
    expect(r.cascade!.steps.map((s) => s.criterion_id)).toEqual(["modality", "venue", "manual_excluded"]);
    expect(r.cascade!.steps.find((s) => s.criterion_id === "venue")!.gate).toBe(false);
    expect([...r.sinDetalle]).toEqual([]);
  });

  it("si recorta, conserva su gate y queda marcado como criterio sin detalle", () => {
    const r = acreditarConCriteriosSinFilas(bundle(9, 8), sin, inventario, 7);
    expect(r.status).toBe("complete");
    const venue = r.cascade!.steps.find((s) => s.criterion_id === "venue")!;
    expect(venue.gate).toBe(true);
    expect(venue.total.excluded_ch).toBe(1);
    expect([...r.sinDetalle]).toEqual(["venue"]);
    expect(r.anchors!.rows.map((a) => a.criterion_id)).toEqual(["modality"]);
  });

  it("sin criterios vacíos se acredita igual que siempre", () => {
    const r = acreditarConCriteriosSinFilas(bundle(8, 8), new Set(), inventario, 7);
    expect(r.status).toBe("invalid");
    expect([...r.sinDetalle]).toEqual([]);
  });
});
