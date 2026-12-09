import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";

import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { renderPestana } from "../TerritorialMonitoreoPage";

import { normalizarMuestraRuralMonitoreo } from "../../../../../api/monitoreoTerritorialMuestraRural";
import { lineaDeReemplazo, MuestraRuralPorCentro } from "./MuestraRuralPorCentro";

const crudo = (disponible: boolean) => ({
  schema: ["monitoreo_territorial_muestra_rural_v1"],
  disponible: [disponible],
  columna: [disponible ? "cp" : ""],
  motivo: [disponible ? "" : "sin_mapear"],
  distritos: [{
    ubigeo: ["010101"], distrito: ["Chachapoyas"], provincia: ["Chachapoyas"],
    meta: [24], cuenta: [disponible ? 20 : "NA"], falta: [disponible ? 4 : "NA"], completos: [1], fuera_de_muestra: [disponible ? 1 : "NA"],
    centros: [
      { upm: ["0101010001"], nombres: ["Centro 1"], cierto: [true], meta: [16], en_titular: [disponible ? 18 : "NA"], en_reemplazo: [disponible ? 0 : "NA"],
        efectivas: [disponible ? 18 : "NA"], falta: [disponible ? 0 : "NA"], exceso: [disponible ? 2 : "NA"], reemplazo: [""], reemplazo_nombres: [],
        usa_reemplazo: [false], en_ambos: [false], estado: [disponible ? "completo" : "sin_variable"] },
      { upm: ["0101010002"], nombres: ["Centro 2", "Centro 7"], cierto: [false], meta: [8], en_titular: [disponible ? 0 : "NA"], en_reemplazo: [disponible ? 2 : "NA"],
        efectivas: [disponible ? 2 : "NA"], falta: [disponible ? 6 : "NA"], exceso: [disponible ? 0 : "NA"], reemplazo: ["0101010003"], reemplazo_nombres: ["Centro 3"],
        usa_reemplazo: [disponible], en_ambos: [false], estado: [disponible ? "en_curso" : "sin_variable"] },
    ],
  }],
  total: { meta: [24], cuenta: [disponible ? 20 : "NA"], falta: [disponible ? 4 : "NA"], centros: [2], completos: [disponible ? 1 : "NA"] },
  avisos: disponible ? [] : [{ code: ["W_MONITOREO_RURAL_SIN_CENTRO"], message: ["Falta atar la columna del centro poblado."] }],
});

describe("muestra rural en Avance › Faltante (ADR 0158 §9)", () => {
  it("normaliza el contrato y devuelve null sin muestra", () => {
    expect(normalizarMuestraRuralMonitoreo(undefined)).toBeNull();
    expect(normalizarMuestraRuralMonitoreo({})).toBeNull();
    const m = normalizarMuestraRuralMonitoreo(crudo(true));
    expect(m?.distritos[0].centros[1].nombres).toEqual(["Centro 2", "Centro 7"]);
    expect(m?.distritos[0].centros[1].enReemplazo).toBe(2);
    expect(m?.total.cuenta).toBe(20);
  });

  it("dice lo hecho por centro, el reemplazo trabajado y lo que queda fuera", () => {
    const m = normalizarMuestraRuralMonitoreo(crudo(true))!;
    const html = renderToStaticMarkup(<MuestraRuralPorCentro modelo={m} />);
    expect(html).toContain("Muestra rural por centro poblado");
    expect(html).toContain("20 de 24 encuestas");
    expect(html).toContain("18 de 16");
    expect(html).toContain("Centro 2, Centro 7");
    expect(html).toContain("2 encuestas en su reemplazo, Centro 3");
    expect(html).not.toContain("en centros que no son elegidos");  // lo dice el aviso, una vez
    expect(lineaDeReemplazo(m.distritos[0].centros[0])).toBe("");
  });

  it("sin la columna del centro no pinta ceros: dice sin variable y avisa", () => {
    const m = normalizarMuestraRuralMonitoreo(crudo(false))!;
    expect(m.distritos[0].centros[0].efectivas).toBeNull();
    const html = renderToStaticMarkup(<MuestraRuralPorCentro modelo={m} />);
    expect(html).toContain("sin variable de 16");
    expect(html).toContain("Falta atar la columna del centro poblado.");
    expect(html).not.toContain("0 de 16");
  });

  it("sin cuota por UMP ni envío por cuotas, Faltante muestra igual la muestra rural", () => {
    const reports = { schema: "monitoreo_territorial_dashboard_v1", muestra_rural: crudo(true) } as unknown as MonitoreoTerritorialDashboard;
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=avance&pestana=faltante"]}>
        {renderPestana({ seccion: "avance", pestana: "faltante", panel: null }, reports, { cortes: { avance: reports, validacion: reports, consultas: null } })}
      </MemoryRouter>,
    );
    expect(html).toContain("Muestra rural por centro poblado");
    expect(html).not.toContain("Sin cuota territorial configurada");
  });
});
