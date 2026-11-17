import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirEquipo, estadoDeExcepcion, rotuloDeDistritos } from "./equipoModel";
import { casosEnObservacion } from "./bandejaModel";

const CONSULTAS = {
  production_annulments: {
    responsibles: [
      { key: "p198_a", label: "P198 · Aplicador Uno", pulso_code: "P198", responses: 80, valid_responses: 74, umps: 9, districts: "ATE · SAN MARTIN DE PORRES", latest_activity: "2026-07-02", status: "activo" },
      { key: "p702_b", label: "P702 · Aplicador Dos", pulso_code: "P702", responses: 311, valid_responses: 88, umps: 13, districts: "LOS OLIVOS", latest_activity: "2026-06-20", status: "anulado" },
    ],
  },
  internal_queries: {
    review_cases: [
      { id: "1", type: "gps", response_id: "r1", motivo: "gps_lejos", pulso_code: "P198", ump: "UMP 145" },
      { id: "2", type: "gps", response_id: "r2", motivo: "gps_sin_gps", pulso_code: "p198", ump: "145" },
      { id: "3", type: "duration", response_id: "r3", motivo: "duracion_corta", pulso_code: "P198", ump: "UMP 12" },
      // La misma respuesta con otra señal (motor anterior) y una UMP iniciada incompleta: ninguna es un caso más.
      { id: "4", type: "duration", response_id: "r1", motivo: "duracion_corta", pulso_code: "P198", ump: "UMP 145" },
      { id: "5", type: "ump", response_id: "", pulso_code: "P198", ump: "UMP 20" },
    ],
  },
} as unknown as MonitoreoTerritorialDashboard;

const VALIDACION = {
  response_audit: [
    { pulso_code: "P198", geo_estado: "geo_ok", duration_seconds: 800, submission_date_iso: "2026-06-16", advance_valid: true },
    { pulso_code: "P198", geo_estado: "geo_no_defendible", duration_seconds: 200, submission_date_iso: "2026-06-16", advance_valid: true },
    { pulso_code: "P198", geo_estado: "geo_sin_gps", duration_seconds: 90, submission_date_iso: "2026-06-17", advance_valid: false },
    { pulso_code: "P900", geo_estado: "geo_ok", duration_seconds: 700, submission_date_iso: "2026-06-18", advance_valid: true },
  ],
} as unknown as MonitoreoTerritorialDashboard;

describe("Control › Equipo", () => {
  const modelo = construirEquipo(CONSULTAS, VALIDACION);
  const p198 = modelo.filas.find((fila) => fila.codigo === "P198")!;

  it("una fila por código, los activos primero y con su base de anulaciones", () => {
    expect(modelo.filas.map((fila) => [fila.codigo, fila.anulado])).toEqual([["P198", false], ["P702", true]]);
    expect(p198).toMatchObject({ codigo: "P198", nombre: "Aplicador Uno", aplicador: "P198, Aplicador Uno", recibidas: 80, cuentan: null, umps: 9, distritos: ["Ate", "San Martín de Porres"], ultimo: "02/07" });
  });

  it('"Cuentan" es la base del avance cuando el corte la trae, no la efectiva de la plataforma', () => {
    const conValidadas = {
      production_annulments: {
        responsibles: [{ key: "p198_a", label: "P198 · Aplicador Uno", pulso_code: "P198", responses: 80, valid_responses: 74, advance_valid_responses: 69, status: "activo" }],
      },
    } as unknown as MonitoreoTerritorialDashboard;
    expect(construirEquipo(conValidadas, VALIDACION).filas[0].cuentan).toBe(69);
  });

  it('sin la cifra validada (corte anterior) "Cuentan" queda sin dato, no con consentimientos', () => {
    expect(p198.cuentan).toBeNull();
  });

  it("las señales del código salen de la auditoría con su base", () => {
    expect(p198.gpsObservado).toEqual({ casos: 1, base: 2, texto: "50 %" });
    expect(p198.cortas).toBe(2);
    expect(modelo.dias).toEqual(["2026-06-16", "2026-06-17", "2026-06-18"]);
    expect(p198.porDia).toEqual([2, 0, 0]);
  });

  // M14 del checklist de zonas (2026-11-15): Equipo decía "En bandeja" contando filas de la bandeja (una respuesta
  // con dos señales valía dos y las UMP iniciadas incompletas entraban). Ahora cuenta los casos en observación con
  // la regla de la bandeja: cada respuesta una vez, por su motivo principal, sin las UMP.
  it("los casos en observación del código con la regla de la bandeja, por motivo principal y por UMP", () => {
    expect(p198.enObservacion).toBe(3);
    expect(p198.senales).toEqual([
      { tipo: "gps-lejos", rotulo: "GPS a más de 300 m", casos: 1 },
      { tipo: "sin-gps", rotulo: "Sin GPS", casos: 1 },
      { tipo: "corta", rotulo: "Duración de 2 a 5 min", casos: 1 },
    ]);
    expect(p198.umpsConSenal).toEqual([{ ump: "145", casos: 2 }, { ump: "12", casos: 1 }]);
  });

  it("la suma por código es la cifra de la bandeja cuando todos los casos tienen código", () => {
    const total = modelo.filas.reduce((suma, fila) => suma + (fila.enObservacion ?? 0), 0);
    expect(total).toBe(casosEnObservacion(CONSULTAS));
  });

  it("sin auditoría ni bandeja, las señales quedan sin dato y no en cero", () => {
    const sin = construirEquipo({ production_annulments: CONSULTAS.production_annulments } as MonitoreoTerritorialDashboard, null);
    expect(sin.filas[0]).toMatchObject({ gpsObservado: null, cortas: null, porDia: null, enObservacion: null });
  });
});

// M14 (16/11): la fila muestra solo la excepción y los distritos no se unen con comas en la celda.
describe("Equipo: celdas de una línea", () => {
  it("uno se nombra; dos o más se cuentan con la lista en el title", () => {
    expect(rotuloDeDistritos([])).toEqual({ texto: "—", titulo: "" });
    expect(rotuloDeDistritos(["Ate"])).toEqual({ texto: "Ate", titulo: "Ate" });
    expect(rotuloDeDistritos(["Ate", "Comas", "Los Olivos", "San Martín de Porres"])).toEqual({
      texto: "4 distritos",
      titulo: "Ate, Comas, Los Olivos, San Martín de Porres",
    });
  });

  it("el estado solo se dice cuando la producción está anulada", () => {
    expect(estadoDeExcepcion({ anulado: false })).toBeNull();
    expect(estadoDeExcepcion({ anulado: true })).toBe("Producción anulada");
  });
});
