import { describe, expect, it } from "vitest";
import type { MonitoreoState, MonitoreoTerritorialDashboard, MonitoreoTerritorialMapeo } from "../../../../../api/client";
import { construirMapeo } from "./mapeoModel";

const MAPEO = {
  ok: true,
  fase: "field",
  columnas: [],
  variables: [
    { campo: "district_var", etiqueta: "Distrito", apunta_a: "Core/M5_district", resuelta: true, motivo: "" },
    { campo: "sex_var", etiqueta: "Sexo", apunta_a: "", resuelta: false, motivo: "sin_mapear" },
    { campo: "age_var", etiqueta: "Edad", apunta_a: "Core/E1_age", resuelta: false, motivo: "columna_ausente" },
  ],
  aviso: { ok: false, n_pendientes: 2, mensaje: "" },
} as MonitoreoTerritorialMapeo;

const STATE = {
  config: {
    territorial: {
      geo_thresholds_m: { cerca: 150, revision: 300 },
      min_duration_seconds: 60,
      max_duration_seconds: 7200,
      high_age_review: 95,
      district_crosswalk: [
        { kobo_code: "1", kobo_label: "Ate", ubigeo: "150103", distrito: "ATE" },
        { kobo_code: "9", kobo_label: "Otro", ubigeo: "", distrito: "" },
      ],
    },
  },
} as unknown as MonitoreoState;

const REPORTS = {
  source_validity: { field: "consent", field_label: "¿Acepta continuar?", values: ["1"], options: [{ value: "1", label: "Sí" }, { value: "0", label: "No" }], effective_count: 1404, non_effective_count: 289, total_responses: 1693 },
} as unknown as MonitoreoTerritorialDashboard;

describe("Insumos › Mapeo y filtro", () => {
  const modelo = construirMapeo(MAPEO, STATE, REPORTS);

  it("cada rol con su columna y si está en la base, con el motivo de la falta", () => {
    expect(modelo.roles?.map((rol) => [rol.rol, rol.columna, rol.estado, rol.rotuloDeEstado])).toEqual([
      ["Distrito", "Core/M5_district", "encontrada", "En la base"],
      ["Sexo", "", "sin-mapear", "Sin columna"],
      ["Edad", "Core/E1_age", "ausente", "Columna ausente"],
    ]);
    expect(modelo.pendientes).toBe(2);
  });

  it("el filtro de efectivas dice cuántas pasan sobre su base", () => {
    expect(modelo.filtro).toEqual({ pregunta: "¿Acepta continuar?", valores: ["Sí"], pasan: 1404, noPasan: 289, base: 1693, proporcion: "83 %" });
  });

  it("los umbrales en sus unidades y los distritos con su ubigeo", () => {
    // W12: los cortes de duración son los del motor (2 y 5 min), los mismos de Señales; no `min_duration_seconds`.
    expect(modelo.umbrales.map((u) => [u.rotulo, u.valor])).toEqual([
      ["GPS cerca de su manzana hasta", "150 m"],
      ["GPS en revisión hasta", "300 m"],
      ["Duración muy corta", "Menos de 2 min"],
      ["Duración corta", "2 a 5 min"],
      ["Duración larga desde", "120 min"],
      ["Edad a revisar desde", "95 años"],
    ]);
    expect(modelo.distritos).toEqual([
      { codigo: "1", etiqueta: "Ate", ubigeo: "150103", distrito: "Ate", ok: true },
      { codigo: "9", etiqueta: "Otro", ubigeo: "", distrito: "Sin distrito", ok: false },
    ]);
  });

  describe("W12: la duración calculada de inicio y fin no es una columna que falta", () => {
    const CON_DURACION = {
      ...MAPEO,
      columnas: [{ nombre: "start", ejemplo: "", no_vacios: 10, cobertura: 1 }, { nombre: "end", ejemplo: "", no_vacios: 10, cobertura: 1 }],
      variables: [...MAPEO.variables, { campo: "duration_var", etiqueta: "Duración", apunta_a: "", resuelta: false, motivo: "sin_mapear" }],
    } as MonitoreoTerritorialMapeo;
    const duracion = (m: ReturnType<typeof construirMapeo>) => m.roles?.find((rol) => rol.campo === "duration_var");

    it("lo que declara el motor en el corte manda: inicio y fin, con sus columnas", () => {
      const corte = { ...REPORTS, response_audit: [{ duration_source_type: "start_end", duration_source: "start -> end" }] } as unknown as MonitoreoTerritorialDashboard;
      const m = construirMapeo(CON_DURACION, STATE, corte);
      expect(duracion(m)).toMatchObject({ estado: "calculada", rotuloDeEstado: "Calculada de inicio y fin", columnas: ["start", "end"] });
      // No cuenta como pendiente: siguen las dos de antes.
      expect(m.pendientes).toBe(2);
    });

    it("sin corte, la misma regla del motor sobre la config y las columnas de la base", () => {
      const state = { config: { territorial: { ...STATE.config?.territorial, start_var: "start", end_var: "end" } } } as unknown as MonitoreoState;
      expect(duracion(construirMapeo(CON_DURACION, state, REPORTS))?.estado).toBe("calculada");
      const sinFin = { config: { territorial: { ...STATE.config?.territorial, start_var: "start", end_var: "fin_que_no_existe" } } } as unknown as MonitoreoState;
      expect(duracion(construirMapeo(CON_DURACION, sinFin, REPORTS))?.estado).toBe("sin-mapear");
    });

    it("si el motor dice que no hay duración, el rol sigue sin columna", () => {
      const corte = { ...REPORTS, response_audit: [{ duration_source_type: "missing", duration_source: "" }] } as unknown as MonitoreoTerritorialDashboard;
      const state = { config: { territorial: { ...STATE.config?.territorial, start_var: "start", end_var: "end" } } } as unknown as MonitoreoState;
      expect(duracion(construirMapeo(CON_DURACION, state, corte))).toMatchObject({ estado: "sin-mapear", rotuloDeEstado: "Sin columna" });
    });
  });

  it("sin el mapeo del motor los roles quedan sin dato, no vacíos", () => {
    expect(construirMapeo(null, STATE, REPORTS).roles).toBeNull();
  });
});
