import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirNoCuentan, fraseDeNoCuentan } from "./noCuentanModel";

const fila = (extra: Record<string, unknown>) => ({
  response_id: "aaaaaaaa-0000", distrito: "ATE", responsible_display: "P105 · Patricia Flores", declared_ump_raw: "64",
  submission_date_iso: "2026-11-10", submission_hour: "04:21pm", advance_valid: true, source_effective: true, issues: "", ...extra,
});

describe("Control › Bandeja › No cuentan", () => {
  const corte = {
    response_audit: [
      fila({ row_index: 1 }),
      fila({ row_index: 2, response_id: "b25bac18-x", consent: "0", advance_valid: false, source_effective: false, issues: "consentimiento_no;duracion_revision;filtro_avance_no_valido" }),
      fila({ row_index: 3, response_id: "a0f0d291-x", advance_valid: false, issues: "id_duplicado" }),
      fila({ row_index: 4, response_id: "a0f0d291-x", advance_valid: false, issues: "id_duplicado" }),
      fila({ row_index: 5, response_id: "85463930-x", advance_valid: false, issues: "menor_edad" }),
      fila({ row_index: 6, response_id: "0be4c438-x", advance_valid: false, issues: "ump_sin_cruce", declared_ump_raw: "137" }),
      fila({ row_index: 7, response_id: "anulada0-x", advance_valid: false, production_annulled: true, issues: "" }),
    ],
  } as unknown as MonitoreoTerritorialDashboard;
  const modelo = construirNoCuentan(corte);

  it("lista los formularios que no cuentan, uno por fila, sin los anulados a mano", () => {
    expect(modelo.casos.map((caso) => caso.motivo)).toEqual(["sin-consentimiento", "duplicado", "duplicado", "menor-de-edad", "ump-fuera"]);
    expect(new Set(modelo.casos.map((caso) => caso.id)).size).toBe(5);
    expect(modelo.casos[0]).toMatchObject({ etiqueta: "b25bac18", aplicador: "P105, Patricia Flores", distrito: "Ate", ump: "64", hora: "16:21" });
  });

  it("cuenta por motivo y lo dice en una frase", () => {
    expect(modelo.porMotivo.map((item) => [item.rotulo, item.casos])).toEqual([
      ["Sin consentimiento", 1], ["Formulario duplicado", 2], ["Menor de 18 años", 1], ["UMP fuera de la muestra", 1],
    ]);
    expect(fraseDeNoCuentan(modelo.porMotivo)).toBe("1 sin consentimiento, 1 caso duplicado (2 formularios), 1 menor de 18 años, 1 con UMP fuera de la muestra");
  });

  it("sin response_audit en el corte no afirma un cero", () => {
    expect(construirNoCuentan({} as MonitoreoTerritorialDashboard).disponible).toBe(false);
  });
});
