import { describe, expect, it } from "vitest";
import type { MonitoreoState, MonitoreoTerritorialDashboard, MonitoreoTerritorialMapeo } from "../../../../../api/client";
import { nombreDeDistrito } from "../rotulos";
import { construirMapeo, filaDeDistrito } from "./mapeoModel";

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
      min_duration_seconds: 420,
      duracion_umbral_declarado: true,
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
    // La corta llega al umbral que declaró el estudio (`min_duration_seconds`, el mismo que lee el motor); la muy
    // corta es fija en 2 min (checklist-calidad-duracion-2026-11-19).
    expect(modelo.umbrales.map((u) => [u.rotulo, u.valor])).toEqual([
      ["GPS cerca de su manzana hasta", "150 m"],
      ["GPS en revisión hasta", "300 m"],
      ["Duración muy corta", "Menos de 2 min"],
      ["Duración corta", "2 a 7 min"],
      ["Duración larga desde", "120 min"],
      ["Edad a revisar desde", "95 años"],
    ]);
    expect(modelo.distritos).toEqual([
      { codigo: "1", etiqueta: "Ate", ubigeo: "150103", distrito: "Ate", ok: true, nombre: "Ate", clave: "1", alias: "" },
      { codigo: "9", etiqueta: "Otro", ubigeo: "", distrito: "Sin distrito", ok: false, nombre: "Otro", clave: "9", alias: "" },
    ]);
  });

  // W17 (QA en ACNURCG, 16/11): "smp San Martin de Porres … San Martín de Porres", el nombre tres veces.
  it("cada distrito dice su nombre una vez, con el código sólo si aporta", () => {
    const fila = filaDeDistrito({ kobo_code: "smp", kobo_label: "San Martin de Porres", ubigeo: "150135", distrito: "SAN MARTIN DE PORRES" });
    expect([fila.nombre, fila.clave, fila.alias, fila.ubigeo]).toEqual([nombreDeDistrito("SAN MARTIN DE PORRES"), "smp", "", "150135"]);
    const pintado = [fila.nombre, fila.alias, fila.clave].filter(Boolean).join(" ");
    expect(pintado.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").match(/san martin de porres/g)).toHaveLength(1);
    // El código que es el mismo nombre no se repite; la etiqueta que nombra otra cosa, sí va.
    expect(filaDeDistrito({ kobo_code: "ATE", kobo_label: "Ate", ubigeo: "150103", distrito: "ATE" })).toMatchObject({ nombre: "Ate", clave: "", alias: "" });
    expect(filaDeDistrito({ kobo_code: "cercado", kobo_label: "Cercado", ubigeo: "150101", distrito: "LIMA" })).toMatchObject({ nombre: "Lima", clave: "", alias: "Cercado" });
    // La base que guarda el ubigeo como código no lo repite al lado del nombre.
    expect(filaDeDistrito({ kobo_code: "150110", kobo_label: "Comas", ubigeo: "150110", distrito: "COMAS" })).toMatchObject({ nombre: "Comas", clave: "", ubigeo: "150110" });
    // Sin ubigeo, el nombre es el de la plataforma.
    expect(filaDeDistrito({ kobo_code: "x9", kobo_label: "Otro", ubigeo: "", distrito: "" })).toMatchObject({ nombre: "Otro", clave: "x9", ok: false });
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

  // N30: en un envío por cuotas el rol de UMP no aplica. Rojo antes: salía "Columna ausente" en ámbar y contaba como pendiente.
  it("un rol que no aplica al estudio no se lista ni cuenta como pendiente", () => {
    const todos = construirMapeo(MAPEO, STATE, REPORTS);
    const sinEdad = construirMapeo(MAPEO, STATE, REPORTS, new Set(["age_var"]));
    expect(sinEdad.roles?.map((r) => r.campo)).not.toContain("age_var");
    expect(sinEdad.pendientes).toBe(todos.pendientes - 1);
  });
});
