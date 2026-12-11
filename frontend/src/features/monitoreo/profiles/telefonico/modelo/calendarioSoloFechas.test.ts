import { describe, expect, it } from "vitest";
import { diasEntreFechas, lecturaDelCronograma, upsertAcreditacionFieldSchedulePhase } from "./calendarioModel";

// T12 del mapa de Monitoreo: el calendario pide solo inicio y fin; las semanas que guarda el motor salen de las fechas.
describe("calendario de campo con solo fechas", () => {
  it("cuenta los días del plan con el primero y el último", () => {
    expect(diasEntreFechas("2026-07-01", "2026-07-14")).toBe(14);
    expect(diasEntreFechas("2026-07-01", "2026-07-01")).toBe(1);
    expect(diasEntreFechas("2026-07-14", "2026-07-01")).toBeNull();
    expect(diasEntreFechas("", "2026-07-01")).toBeNull();
  });

  it("guarda las semanas que cubren las fechas", () => {
    const [fase] = upsertAcreditacionFieldSchedulePhase([], {
      startWeek: 1, durationWeeks: 1, startDate: "2026-07-01", endDate: "2026-07-15", reportWeekday: "",
    });
    expect(fase).toMatchObject({ start_week: 1, end_week: 3, start_date: "2026-07-01", end_date: "2026-07-15" });
  });

  it("la lectura dice las fechas y los días, sin semanas", () => {
    const lectura = lecturaDelCronograma({ startWeek: 1, durationWeeks: 3, startDate: "2026-07-01", endDate: "2026-07-14", reportWeekday: "" });
    expect(lectura).toEqual({ fechas: "01/07/26 a 14/07/26", duracion: "14 días de campo" });
  });
});
