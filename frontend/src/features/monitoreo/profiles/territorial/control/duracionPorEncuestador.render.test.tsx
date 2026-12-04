/**
 * Territorial, Calidad › Duración con los bloques del motor: una fila por encuestador con su tablero (cifras, GPS
 * frente al equipo y sus casos de la cola baja con distrito, UMP y GPS) en lugar de las tablas de casos cortos y por
 * encuestador, que quedan solo para un corte sin esos bloques.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoReportBlock, MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { TerritorialDurationControl } from "../TerritorialDurationControl";

const bloque = (id: string, rows: Array<Record<string, unknown>>): MonitoreoReportBlock => ({
  id, title: id, columns: Object.keys(rows[0] ?? {}), rows: rows as MonitoreoReportBlock["rows"], note: "",
});

function fila(indice: number, extra: Record<string, unknown> = {}) {
  return {
    response_id: `caso${String(indice).padStart(4, "0")}-x`, row_index: indice, advance_valid: true, source_effective: true,
    distrito: "SAN JUAN DE MIRAFLORES", advance_block_ump: "UMP 143", responsible_display: "P597 · Vargas Quispe Ana",
    pulso_code: "P597", submission_date_iso: "2026-06-20", duration_seconds: 900, duration_source_type: "start_end",
    duration_source: "start -> end", geo_estado: "geo_ok", ...extra,
  };
}

const CORTE = {
  response_audit: [
    ...Array.from({ length: 8 }, (_, i) => fila(i)),
    fila(20, { duration_seconds: 200, geo_estado: "geo_no_defendible" }),
    fila(30, { responsible_display: "P824 · Revilla Ciriaco Marco", pulso_code: "P824" }),
  ],
  calidad_duracion: [
    bloque("calidad_duracion_resumen", [{ Efectivas: 10, "Con duración": 10, "Sin duración": 0, Normales: 9, Cortas: 1, "Muy cortas": 0, Apartadas: 0,
      "Umbral segundos": 300, "Muy corta segundos": 120, "Apartar desde segundos": 7200, "Mediana minutos": 15, "P25 minutos": 15, "P75 minutos": 15,
      "P10 minutos": 15, "En el 10 % más corto": 1 }]),
    bloque("calidad_duracion_distribucion", [{ "Desde minutos": 0, "Hasta minutos": 30, Casos: 10, Clase: "normal" }]),
    bloque("calidad_duracion_responsable", [
      { Responsable: "P597 · Vargas Quispe Ana", "Con duración": 9, "Menos del umbral": 1, "Muy cortas": 0, "% menos del umbral": 11.1, "Mediana minutos": 15, Apartadas: 0, "Con auditoría": 0, "En el 10 % más corto": 1, Recuperadas: 0, Minutos: "3.3:a;15.0:r;15.0:r;15.0:r;15.0:r;15.0:r;15.0:r;15.0:r;15.0:r" },
      { Responsable: "P824 · Revilla Ciriaco Marco", "Con duración": 1, "Menos del umbral": 0, "Muy cortas": 0, "% menos del umbral": 0, "Mediana minutos": 15, Apartadas: 0, "Con auditoría": 0, "En el 10 % más corto": 0, Recuperadas: 0, Minutos: "15.0" },
    ]),
    bloque("calidad_duracion_cortas", [{ Caso: "P597", Responsable: "P597 · Vargas Quispe Ana", Fecha: "2026-06-20", "Duración segundos": 200, Clase: "corta", "Response ID": "caso0020-x" }]),
    bloque("calidad_duracion_parte_baja", [{ Caso: "P597", Responsable: "P597 · Vargas Quispe Ana", Fecha: "2026-06-20", "Duración segundos": 200, Clase: "corta", "Response ID": "caso0020-x" }]),
    bloque("calidad_duracion_apartadas", []),
  ],
} as unknown as MonitoreoTerritorialDashboard;

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("Territorial, Duración por encuestador", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=control&pestana=senales&panel=duracion"]}>
      <TerritorialDurationControl reports={CORTE} onOpenGeoCase={() => undefined} />
    </MemoryRouter>,
  );
  const visible = texto(html);

  it("reemplaza las tablas por una fila por encuestador, con su nombre como en el resto del perfil", () => {
    expect(visible).toContain("Duración por encuestador");
    expect(visible).toContain("P597, Vargas Quispe Ana");
    expect(visible).not.toContain("·");
    expect(visible).not.toContain("Casos cortos");
  });

  it("el tablero suma el GPS frente al equipo y los casos llevan distrito, UMP y GPS", () => {
    expect(visible).toContain("GPS a más de 150 m de la manzana");
    expect(visible).toContain("1 (11.1 %)");
    expect(visible).toContain("De 9 con GPS. Equipo: 10 %");
    expect(visible).toContain("San Juan de Miraflores");
    expect(visible).toContain("Más de 300 m");
    expect(html).toContain('aria-label="Abrir la ficha del caso P597"');
  });
});
