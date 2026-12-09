/**
 * Control e Insumos animados (16 nov 2026, M2 y M12). Lo que se fija es lo que la captura no dice sola: que las
 * barras declaren el gesto de llenado, que las columnas de Historial crezcan desde la base con su eje, que las
 * cifras destacadas sean cifras que cuentan, y que la espera de Subsanaciones, Ocurrencias y Mapeo sea la silueta
 * de la vista (sus marcos y títulos, piezas del kit, `aria-busy`) y no el spinner que hacía saltar los bloques.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test } from "vitest";

import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../api/client";
import { CORTE_DE_CUOTAS } from "./avance/fixtures/corteDeCuotas";
import { AnulacionesTab } from "./control/AnulacionesTab";
import { EsqueletoDeOcurrencias, OcurrenciasTab } from "./control/OcurrenciasTab";
import { SenalesTab } from "./control/SenalesTab";
import { EsqueletoDeSubsanaciones } from "./control/SubsanacionesTab";
import { esqueletoDePestana } from "./esqueletoDePestana";
import { HistorialTab } from "./insumos/HistorialTab";
import { MapeoTab } from "./insumos/MapeoTab";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (relativo: string) => fs.readFileSync(path.join(AQUI, relativo), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const pintar = (nodo: ReactNode, ruta = "/monitoreo?modo=territorial&seccion=control") =>
  renderToStaticMarkup(<MemoryRouter initialEntries={[ruta]}>{nodo}</MemoryRouter>);
const llenas = (html: string) => html.match(/<i data-entra="llena" style="width:[^"]*--i:\d+"/g) ?? [];

const AUDITORIA = {
  response_audit: [
    { distrito: "ATE", geo_estado: "geo_no_defendible", distance_m: 628, duration_seconds: 895, duration_operational_status: "normal", advance_valid: true },
    { distrito: "ATE", geo_estado: "geo_sin_gps", distance_m: null, duration_seconds: 100, duration_operational_status: "muy_corto", advance_valid: true },
  ],
} as unknown as MonitoreoTerritorialDashboard;

const ANULACIONES = {
  ...CORTE_DE_CUOTAS,
  production_annulments: {
    summary: { annulled_responses: 5, affected_umps: 2 },
    rows: [{ district: "LOS OLIVOS" }, { district: "LOS OLIVOS" }, { district: "ATE" }],
    entries: [{ id: "a1", status: "active", scope: "all_production", responsible_label: "P702", reason: "GPS fuera", created_at: "2026-06-26T16:51:00", impact: { responses_excluded: 5, valid_responses_excluded: 3, umps_affected: 2 } }],
    affected_blocks: [{ block_id: "m1301", ump: "1301", manzana: "0900", district: "LOS OLIVOS", responses_annulled: 2, valid_annulled: 1 }],
  },
} as unknown as MonitoreoTerritorialDashboard;

const OCURRENCIAS = {
  ...CORTE_DE_CUOTAS,
  field_occurrences: {
    summary: { total_records: 3, intentos: 200, efectivas: 30, no_efectivas: 170 },
    by_outcome: [{ key: "efectiva", label: "Efectiva", total: 30 }, { key: "no_contesta", label: "No contesta", total: 90 }],
    by_district: [{ distrito: "ATE", intentos: 200, ump_reportadas: 2, efectivas: 30, outcomes: [{ key: "no_contesta", label: "No contesta", total: 90 }] }],
    by_day: [{ date: "2026-06-13", intentos: 120, efectivas: 20 }, { date: "2026-06-14", intentos: 80, efectivas: 10 }],
    by_ump: [{ ump: "UMP 143", has_report: true, reportes: 1, efectivas: 9, intentos: 100 }],
  },
} as unknown as MonitoreoTerritorialDashboard;

const ESTADO = {
  sources: [{ id: "kobo-campo", kind: "kobo", label: "Campo", enabled: true, role: "respuestas" }],
  config: { territorial: { phase_sources: { field: { source_id: "kobo-campo" } }, geo_thresholds_m: { cerca: 150, revision: 300 } } },
  territorial_update_history: [
    { id: "1", type: "sync", source_id: "kobo-campo", response_count: 216, status: "ok", created_at: "2026-06-13T15:00:00Z" },
    { id: "2", type: "sync", source_id: "kobo-campo", response_count: 260, status: "ok", created_at: "2026-06-14T15:00:00Z" },
    { id: "3", type: "sync", source_id: "kobo-campo", response_count: 300, status: "ok", created_at: "2026-06-15T15:00:00Z" },
  ],
} as unknown as MonitoreoState;

describe("barras que se llenan (M2)", () => {
  test("Señales: cada tramo de los dos histogramas, escalonado", () => {
    const html = pintar(<SenalesTab reports={AUDITORIA} />);
    expect(llenas(html).length).toBeGreaterThanOrEqual(4);
    expect(html).not.toMatch(/mon-sen-barra" aria-hidden="true"><i style=/);
  });

  test("Anulaciones: las barras por distrito", () => {
    const html = pintar(<AnulacionesTab reports={ANULACIONES} phase="field" />);
    const distritos = html.slice(html.indexOf("mon-anu-barras"));
    expect(llenas(distritos).length).toBeGreaterThanOrEqual(1);
  });

  test("Ocurrencias: la barra de motivos y los tramos de tasa; las columnas por día crecen desde la base", () => {
    const html = pintar(<OcurrenciasTab reports={OCURRENCIAS} />);
    expect(html).toMatch(/class="mon-ocu-barra" data-entra="llena"/);
    expect(llenas(html.slice(html.indexOf("mon-ocu-tramos"))).length).toBe(10);
    expect(html).toMatch(/<li style="--i:1"/);
    const css = leer("control/ocurrencias.css");
    expect(css).toMatch(/@keyframes mon-ocu-columna-crece\s*\{\s*from\s*\{\s*transform:\s*scaleY\(0\);/);
    expect(css).toMatch(/\.mon-ocu-columna i\s*\{[^}]*transform-origin:\s*center bottom;[^}]*animation:\s*mon-ocu-columna-crece/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.mon-ocu-columna i\s*\{\s*animation:\s*none;/);
  });

  test("Mapeo: la barra del filtro de efectivas", () => {
    const html = pintar(
      <MapeoTab
        reports={{ source_validity: { field: "c", field_label: "¿Acepta?", values: ["1"], effective_count: 10, non_effective_count: 2, total_responses: 12 } } as unknown as MonitoreoTerritorialDashboard}
        state={ESTADO}
        version=""
        onEditarMapeo={() => undefined}
        onEditarFiltro={() => undefined}
      />,
    );
    expect(html).toMatch(/mon-ins-barra" aria-hidden="true"><i data-entra="llena" style="width:83\.3/);
  });
});

describe("Historial: Respuestas en cada lectura (M2)", () => {
  const html = pintar(<HistorialTab reports={null} state={ESTADO} fuenteActiva="kobo-campo" />, "/monitoreo?modo=territorial&seccion=insumos&pestana=historial");

  test("tiene un eje con el máximo, la mitad y el cero, guías y la primera y última fecha", () => {
    expect(html).toMatch(/class="mon-ins-serie-eje" aria-hidden="true"><b>300<\/b><b>150<\/b><b>0<\/b>/);
    expect(html.match(/<line /g)?.length).toBe(3);
    expect(html).toMatch(/<figcaption class="mon-ins-serie-fechas"><span>[^<]+<\/span><span>[^<]+<\/span><\/figcaption>/);
  });

  test("cada columna lleva su lugar en el barrido y la hoja la hace crecer desde la base", () => {
    expect(html.match(/<rect [^>]*style="--t:(0|0\.5|1)"/g)?.length).toBe(3);
    const css = leer("insumos/insumos.css");
    expect(css).toMatch(/@keyframes mon-ins-serie-crece\s*\{\s*from\s*\{\s*transform:\s*scaleY\(0\);/);
    expect(css).toMatch(/\.mon-ins-serie-grande rect\s*\{[^}]*transform-box:\s*fill-box;[^}]*transform-origin:\s*center bottom;[^}]*animation-delay:\s*calc\(var\(--t, 0\) \* 90ms\)/);
    expect(css).toMatch(/prefers-reduced-motion: reduce\)\s*\{\s*\.mon-ins-serie-grande rect\s*\{\s*animation:\s*none;/);
  });
});

describe("cifras que cuentan (M2)", () => {
  test.each([
    ["control/AnulacionesTab.tsx", /<CifraQueCuenta as="b" valor=\{modelo\.casosFuera\}/],
    ["control/OcurrenciasTab.tsx", /<dd><CifraQueCuenta valor=\{modelo\.intentos\}[\s\S]*valor=\{modelo\.efectivas\}[\s\S]*valor=\{modelo\.tasa\}[\s\S]*valor=\{modelo\.noEfectivas\}/],
    ["insumos/FuenteDeConexion.tsx", /valor: <CifraQueCuenta valor=\{cifra\.valor\} \/>[\s\S]*<CifraQueCuenta valor=\{principal\.valor\} \/>[\s\S]*cifrasQueCuentan\(cifras\)/],
  ])("%s", (archivo, patron) => {
    expect(leer(archivo)).toMatch(patron);
  });
});

describe("la espera tiene la forma de la vista (M12)", () => {
  test("Subsanaciones: las tres columnas con sus títulos, piezas del kit, sin spinner ni marca de readiness", () => {
    const html = pintar(<EsqueletoDeSubsanaciones />);
    expect(html).toMatch(/^<section class="mon-sub mon-sub--esqueleto" aria-label="Subsanaciones" aria-busy="true"/);
    for (const titulo of ["Celdas con déficit", "Paquetes sugeridos", "Mapa del paquete", "Subsanaciones aplicadas"]) expect(html).toContain(titulo);
    expect(html).toContain('class="mon-sub-derecha"');
    expect(html.match(/class="pulso-skeleton /g)?.length).toBeGreaterThan(20);
    expect(html).toMatch(/role="status">Cargando las subsanaciones/);
    expect(html).not.toContain("pulso-states-spinner");
    expect(html).not.toContain("data-audit-ready");
  });

  test("Ocurrencias: la banda con sus cuatro rótulos, Por distrito, Por día y los diez tramos", () => {
    const html = pintar(<EsqueletoDeOcurrencias />);
    expect(html).toMatch(/^<section class="mon-ocu mon-ocu--esqueleto" aria-label="Ocurrencias" aria-busy="true"/);
    expect(html.match(/<dt>[^<]+<\/dt><dd><span aria-hidden="true" class="pulso-skeleton/g)?.length).toBe(4);
    for (const clase of ["mon-ocu-banda", "mon-ocu-cuerpo", "mon-ocu-distritos", "mon-ocu-dias-panel", "mon-ocu-derecha"]) expect(html).toContain(clase);
    expect(html.slice(html.indexOf("mon-ocu-tramos")).match(/<li>/g)?.length).toBe(10);
    expect(html).not.toContain("data-audit-ready");
  });

  test("la página encuentra la espera de cada pestaña por su dirección", () => {
    const de = (pestana: string, panel: string | null = null) =>
      esqueletoDePestana({ seccion: "control", pestana, panel } as Parameters<typeof esqueletoDePestana>[0]);
    expect(pintar(de("subsanaciones"))).toContain("mon-sub--esqueleto");
    expect(pintar(de("ocurrencias"))).toContain("mon-ocu--esqueleto");
    expect(de("ocurrencias", "ritmo")).toBeNull();
    expect(de("bandeja")).toBeNull();
  });

  test("Mapeo: mientras lee el mapeo, la tabla de roles con sus encabezados y ocho filas de piezas", () => {
    const html = pintar(
      <MapeoTab reports={null} state={ESTADO} version="" onEditarMapeo={() => undefined} onEditarFiltro={() => undefined} />,
      "/monitoreo?modo=territorial&seccion=insumos&pestana=mapeo",
    );
    expect(html).toMatch(/mon-ins-tabla-marco mon-ins-tabla-marco--esqueleto" data-qa-geometry-capacity="owned" aria-busy="true"/);
    expect(html).toMatch(/<th scope="col">Rol<\/th><th scope="col">Columna<\/th><th scope="col">En la base<\/th>/);
    expect(html.match(/data-esqueleto="rol"/g)?.length).toBe(8);
    expect(html).not.toContain("pulso-states-spinner");
    expect(html).toContain('data-audit-ready="false"');
  });
});
