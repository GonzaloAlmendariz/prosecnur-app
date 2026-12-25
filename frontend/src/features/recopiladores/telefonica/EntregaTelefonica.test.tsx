import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { normalizarConfigTelefonica } from "../../../api/materialTelefonica";
import { normalizarSupervisionTelefonica, type SupervisionTelefonica } from "../../../api/materialTelefonicaSupervision";

// La supervisión de la campaña se lee con su hook; aquí llega ya leída (o en lectura) sin red.
const sup = vi.hoisted(() => ({ datos: null as SupervisionTelefonica | null, cargando: false }));
vi.mock("./SupervisionTelefonica", () => ({
  useSupervisionTelefonica: () => ({ datos: sup.datos, cargando: sup.cargando, guardando: false, error: "", recargar: async () => undefined, guardar: async () => false }),
}));

const { EntregaTelefonica } = await import("./SeccionesTelefonicas");

// P5b: «Leyendo la campaña» con la campaña ya leída era una carga que no terminaba
// nunca, y con la marca de readiness habría colgado el QA.
describe("Telefónica › Entrega", () => {
  const pintar = (config: ReturnType<typeof normalizarConfigTelefonica> | null) =>
    renderToStaticMarkup(<MemoryRouter><EntregaTelefonica config={config} /></MemoryRouter>);

  it('mientras no llega la campaña, carga con su marca de "todavía no"', () => {
    const html = pintar(null);
    expect(html).toContain("Leyendo la campaña");
    expect(html).toContain('data-audit-ready="false"');
  });

  it("con la campaña leída y sin columnas, lo dice y no se queda cargando", () => {
    sup.datos = normalizarSupervisionTelefonica({ cortes: [], hoy: "2026-12-01" });
    sup.cargando = false;
    const html = pintar(normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código", lee_monitoreo: [] }));
    expect(html).toContain("no declara columnas de lectura");
    expect(html).not.toContain("Leyendo la campaña");
    expect(html).not.toContain('data-audit-ready="false"');
  });

  it("el traspaso lleva las filas del prototipo con su estado y lo que Monitoreo conecta por su cuenta (etapa 7)", () => {
    sup.datos = normalizarSupervisionTelefonica({
      cortes: [{ id: "corte-2026-11-23", nombre: "Corte I", desde: "2026-11-23", hasta: "2026-11-25", estado: "generada", casos: 4, generada: { tipo: "sheets", spreadsheet_id: "s-1", en: "2026-11-26" } }],
      hoy: "2026-12-01",
    });
    sup.cargando = false;
    const html = pintar(normalizarConfigTelefonica({
      campaign_id: "telefonica.principal", llave: "Código",
      barrido: { construido: true, url: "https://docs.google.com/spreadsheets/d/lib-1/edit", pestana: "Barrido", monitoreo_lo_toma: "material" },
    }));
    for (const t of ["Libro de barrido", "En Drive", "Bases de supervisión", "Corte I subido", "Cortes de supervisión", "De Monitoreo a Material", "Monitoreo conecta por su cuenta", "Las respuestas de la plataforma, en Insumos › Fuentes."]) {
      expect(html).toContain(t);
    }
    expect(html).not.toMatch(/Kobo|SurveyMonkey/);
  });

  it("mientras se lee la supervisión, el traspaso publica que todavía no está listo", () => {
    sup.datos = null;
    sup.cargando = true;
    const html = pintar(normalizarConfigTelefonica({ campaign_id: "telefonica.principal", llave: "Código" }));
    expect(html).toContain("Leyendo");
    expect(html).toContain('data-audit-ready="false"');
  });
});
