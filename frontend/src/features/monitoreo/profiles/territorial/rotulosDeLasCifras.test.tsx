/**
 * Cada cifra con el nombre de lo que cuenta (checklist de zonas de Monitoreo
 * territorial, 2026-11-15):
 *
 * - M14: Equipo decía "En bandeja" por aplicador y Avance › Resumen decía
 *   "Motivos de observación (N casos)" contando cada caso en todos sus
 *   motivos. Los dos cuentan ahora como la bandeja ("Casos en observación",
 *   una vez por motivo principal).
 * - M7: el eje de Ocurrencias › Por día decía "Partes por día" y las barras
 *   son intentos; las fechas "13/07" se recortaban a "13/0".
 * - M8: la cuota por distrito declara si su Total cuadra con la meta.
 */
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../api/client";
import { ResumenTerritorial } from "./avance/Resumen";
import { CORTE_DE_CUOTAS } from "./avance/fixtures/corteDeCuotas";
import { CORTE_DE_RESUMEN } from "./avance/fixtures/corteDeResumen";
import { EquipoTab } from "./control/EquipoTab";
import { OcurrenciasTab } from "./control/OcurrenciasTab";
import { CuotasTab } from "./modelo/CuotasTab";

const pintar = (nodo: ReactNode, ruta: string) => renderToStaticMarkup(<MemoryRouter initialEntries={[ruta]}>{nodo}</MemoryRouter>);

const CONSULTAS = {
  internal_queries: {
    review_cases: [
      { id: "g1", type: "gps", response_id: "r1", motivo: "gps_lejos", pulso_code: "P222", ump: "UMP 145" },
      { id: "d1", type: "duration", response_id: "r1", motivo: "duracion_corta", pulso_code: "P222", ump: "UMP 145" },
      { id: "u1", type: "ump", response_id: "", pulso_code: "P222", ump: "UMP 20" },
    ],
  },
  production_annulments: {
    responsibles: [{ key: "p222", label: "P222 · Aplicador", pulso_code: "P222", responses: 20, umps: 3, districts: "ATE", latest_activity: "2026-06-17", status: "activo" }],
  },
} as unknown as MonitoreoTerritorialDashboard;

describe("Equipo: casos en observación con la regla de la bandeja (M14)", () => {
  it("la columna y el inspector dicen Casos en observación y cuentan la respuesta una vez", () => {
    const html = pintar(<EquipoTab consultas={CONSULTAS} validacion={null} phase="field" />, "/monitoreo?modo=territorial&seccion=control&pestana=equipo&panel=codigo&foco=P222");
    expect(html).not.toContain("En bandeja");
    expect(html).toContain(">Casos en observación</th>");
    expect(html).toMatch(/<dt>Casos en observación<\/dt><dd>1<\/dd>/);
    expect(html).toContain("Motivo principal");
  });
});

describe("Resumen: motivos por motivo principal (M14)", () => {
  it("el título nombra el motivo principal y la lista suma lo que cuenta", () => {
    const html = pintar(<ResumenTerritorial reports={CORTE_DE_RESUMEN} />, "/monitoreo?modo=territorial&seccion=avance&pestana=resumen");
    expect(html).not.toContain("Motivos de observación (");
    expect(html).toContain("Motivo principal de observación");
  });
});

describe("Ocurrencias › Por día (M7)", () => {
  const OCURRENCIAS = {
    field_occurrences: {
      summary: { total_records: 3, intentos: 200, efectivas: 30, no_efectivas: 170 },
      by_outcome: [{ key: "efectiva", label: "Efectiva", total: 30 }],
      by_district: [],
      by_day: [{ date: "2026-07-31", intentos: 120, efectivas: 20 }, { date: "2026-08-01", intentos: 80, efectivas: 10 }],
      by_ump: [],
    },
  } as unknown as MonitoreoTerritorialDashboard;

  it("el eje nombra los intentos y cada fecha va en dos líneas, el mes solo cuando cambia", () => {
    const html = pintar(<OcurrenciasTab reports={OCURRENCIAS} />, "/monitoreo?modo=territorial&seccion=control&pestana=ocurrencias");
    expect(html).not.toContain("Partes por día");
    expect(html).toContain("Intentos por día");
    expect(html).toContain("<small><b>31</b><span>jul</span></small>");
    expect(html).toContain("<small><b>01</b><span>ago</span></small>");
  });
});

describe("Cuotas: el Total frente a la meta del estudio (M8)", () => {
  const estado = { config: { territorial: { sex_var: "Core/E2_sex", age_var: "Core/E1_age" } } } as unknown as MonitoreoState;

  it("si la suma de los distritos no es la meta, lo dice con las dos cifras", () => {
    const avance = { ...CORTE_DE_CUOTAS, advance: { ...CORTE_DE_CUOTAS.advance, meta: 999 } } as MonitoreoTerritorialDashboard;
    const html = pintar(<CuotasTab reports={CORTE_DE_CUOTAS} state={estado} avance={avance} />, "/monitoreo?modo=territorial&seccion=modelo&pestana=cuotas");
    expect(html).toMatch(/no cuadra con la meta del estudio \(999\)/);
  });

  it("si cuadra, no añade aviso", () => {
    // Los dos distritos del corte suman 400.
    const avance = { ...CORTE_DE_CUOTAS, advance: { ...CORTE_DE_CUOTAS.advance, meta: 400 } } as MonitoreoTerritorialDashboard;
    const html = pintar(<CuotasTab reports={CORTE_DE_CUOTAS} state={estado} avance={avance} />, "/monitoreo?modo=territorial&seccion=modelo&pestana=cuotas");
    expect(html).not.toContain("no cuadra");
    expect(html).toContain("<th scope=\"row\">Total</th>");
  });
});
