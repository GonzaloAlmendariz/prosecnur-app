import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { CORTE_DE_CUOTAS } from "../avance/fixtures/corteDeCuotas";
import { RecorridoPorGpsTab } from "./RecorridoPorGpsTab";

const RUTA = "/monitoreo?modo=territorial&seccion=avance&pestana=recorrido";

const VALIDACION = {
  response_audit: [
    { response_id: "a", advance_block_id: "150135063000590", advance_block_manzana: "0590", advance_valid: true, validation_status: "validada", observation_status: "en_observacion", submission_date_iso: "2026-06-17", submission_hour: "10:15:00", sex: "Mujer", age: 34, distance_m: 40, responsible_display: "P132 · Aplicadora de Prueba" },
  ],
} as unknown as MonitoreoTerritorialDashboard;

const CON_PARTE = {
  ...CORTE_DE_CUOTAS,
  field_occurrences: { by_ump: [{ ump: "UMP 143", has_report: true, reportes: 1, efectivas: 8, intentos: 20 }] },
} as unknown as MonitoreoTerritorialDashboard;

function pintar(busqueda: string, avance: MonitoreoTerritorialDashboard | null = CON_PARTE) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[`${RUTA}${busqueda}`]}>
      <RecorridoPorGpsTab avance={avance} validacion={VALIDACION} />
    </MemoryRouter>,
  );
}

const FORMA_DE_CLAVE = /^[a-z0-9]+([_-][a-z0-9]+)+$/;
function textosVisibles(html: string): string[] {
  return html
    .replace(/<(script|style)[^>]*>[\s\S]*?<\/\1>/g, " ")
    .split(/<[^>]+>/)
    .map((texto) => texto.replace(/&quot;/g, "\"").replace(/&amp;/g, "&").trim())
    .filter(Boolean);
}

describe("Avance › Recorrido por GPS", () => {
  it("todo el campo: lista, declara su geometría y lleva los conteos y UMP por distrito", () => {
    const html = pintar("");
    expect(html).toContain('data-audit-ready="monitoreo-territorial-avance-recorrido"');
    expect(html).toContain('data-qa-geometry-group="territorial-recorrido"');
    expect(html).toContain('data-qa-geometry-contract="intrinsic"');
    expect(html).toContain("Todo el campo");
    expect(html).toContain("UMP por distrito");
    expect(html).toContain("Celda de cuota pendiente");
    expect(html).toContain("Tabla de UMP");
  });

  it("el color de las UMP se elige entre Avance UMP y Ocurrencias; sin parte, Ocurrencias queda apagada con la causa", () => {
    const conParte = pintar("");
    expect(conParte).toMatch(/<button[^>]*aria-pressed="false" class="">Ocurrencias<\/button>/);
    const sinParte = pintar("", CORTE_DE_CUOTAS);
    expect(sinParte).toMatch(/<button[^>]*disabled=""[^>]*title="El proyecto no declara el parte de ocurrencias de campo"[^>]*>Ocurrencias<\/button>/);
  });

  it("la UMP se abre con foco=<UMP>: miga de tres niveles, capas y ficha", () => {
    const html = pintar("&foco=143");
    // Los formularios con GPS llegan después: la vista no se declara lista antes.
    expect(html).toContain('data-audit-ready="false"');
    expect(html).toContain(">Todo el campo</button>");
    expect(html).toContain("UMP 143");
    expect(html).toContain("Cuota");
    expect(html).toContain("Solo los que cuentan");
    expect(html).toContain("Asignada a");
  });

  it("el distrito se abre con foco=distrito:<ubigeo> y lleva filtros y búsqueda", () => {
    const html = pintar("&foco=distrito:150135");
    expect(html).toContain("Buscar UMP o encuestador");
    expect(html).toContain("Pendientes");
    expect(html).toContain('aria-label="Distrito"');
  });

  it("la tabla de UMP es un panel direccionable sobre el mapa, con Volver al mapa", () => {
    const html = pintar("&panel=tabla");
    expect(html).toContain('data-pulso-panel="tabla"');
    expect(html).toContain("Volver al mapa");
    expect(html).toContain("Descargar CSV");
  });

  it("sin cuota del corte el vacío lo dice y lleva a Modelo › Cuotas", () => {
    const html = pintar("", null);
    expect(html).toContain('data-audit-ready="vacio:sin-cuota"');
    expect(html).toContain("Abrir Modelo › Cuotas");
  });

  it("ninguna clave del motor llega a la pantalla sin rótulo", () => {
    for (const busqueda of ["", "&foco=143", "&foco=distrito:150135", "&panel=tabla"]) {
      const crudas = textosVisibles(pintar(busqueda)).filter((texto) => FORMA_DE_CLAVE.test(texto));
      expect(crudas, busqueda).toEqual([]);
    }
  });
});
