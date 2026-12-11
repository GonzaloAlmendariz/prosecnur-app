import { describe, expect, it } from "vitest";
import type { MonitoreoStrategyPhase } from "../../../../../api/monitoreo";
import {
  acreditacionScheduleDraftFromPhases,
  extensionesParaGuardar,
  upsertAcreditacionFieldSchedulePhase,
} from "../../telefonico/modelo/calendarioModel";

const fase: MonitoreoStrategyPhase = {
  id: "acreditacion-campo",
  stratum: "Multiactor",
  modality: "mixto",
  start_week: 1,
  end_week: 6,
  start_date: "2026-10-28",
  end_date: "2026-12-04",
  client_report_weekday: "viernes",
  target_rule: "",
  kpi_focus: [],
  kpi_modules: [],
  breakdown_vars: [],
  attempts_var: "",
  outcome_var: "",
  extensions: [{ actors: ["Docentes Campus", "Administrativos"], end_date: "2026-12-11" }],
};

describe("extensión del campo en el plan", () => {
  it("el borrador trae las extensiones de la fase y guardar el plan no las pierde", () => {
    const borrador = acreditacionScheduleDraftFromPhases([fase]);
    expect(borrador.extensions).toEqual([{ actors: ["Docentes Campus", "Administrativos"], end_date: "2026-12-11" }]);
    const [guardada] = upsertAcreditacionFieldSchedulePhase([fase], { ...borrador, reportWeekday: "jueves" });
    expect(guardada.extensions).toEqual(fase.extensions);
    expect(guardada.end_date).toBe("2026-12-04");
  });

  it("solo se guardan las extensiones con fecha y al menos un público", () => {
    expect(extensionesParaGuardar([
      { actors: [], end_date: "2026-12-11" },
      { actors: ["Docentes CENTRUM", "Docentes CENTRUM", " "], end_date: "2026-12-11" },
      { actors: ["Administrativos"], end_date: "" },
    ])).toEqual([{ actors: ["Docentes CENTRUM"], end_date: "2026-12-11" }]);
  });
});
