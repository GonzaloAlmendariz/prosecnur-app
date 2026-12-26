/**
 * W1 (16/11): Control › Señales › Duración era la superficie heredada sin pulir. La QA a 1710 midió nombres con
 * punto medio ("P597 · Vargas"), distritos en mayúsculas, "86 N, 0 C, 1 MC", "500 normales, 26 cortas, 1 muy
 * cortas" sin concordancia y una serie de 14 días sin declarar (el campo empezó el 13/06 y la serie el 19/06),
 * además de tres desplazamientos anidados. Se pinta lo que monta la página (`TerritorialDurationControl`).
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { TerritorialDurationControl } from "../TerritorialDurationControl";

function fila(indice: number, extra: Record<string, unknown> = {}) {
  return {
    response_id: `caso${String(indice).padStart(4, "0")}-x`,
    row_index: indice,
    advance_valid: true,
    source_effective: true,
    distrito: "SAN JUAN DE MIRAFLORES",
    advance_block_ump: "UMP 143",
    responsible_display: "P597 · Vargas Quispe Ana",
    pulso_code: "P597",
    submission_date_iso: `2026-06-${String(13 + (indice % 16)).padStart(2, "0")}`,
    duration_seconds: 900,
    duration_source_type: "start_end",
    duration_source: "start -> end",
    geo_estado: "geo_ok",
    ...extra,
  };
}

const CORTE = {
  response_audit: [
    ...Array.from({ length: 32 }, (_, indice) => fila(indice)),
    fila(40, { duration_seconds: 200 }),
    fila(41, { duration_seconds: 250, submission_date_iso: "2026-06-19" }),
    fila(42, { duration_seconds: 80, responsible_display: "P824 · Revilla Ciriaco Marco", pulso_code: "P824" }),
  ],
} as unknown as MonitoreoTerritorialDashboard;

function pintar(reports: MonitoreoTerritorialDashboard) {
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=control&pestana=senales&panel=duracion"]}>
      <TerritorialDurationControl reports={reports} onOpenGeoCase={() => undefined} />
    </MemoryRouter>,
  );
}

const texto = (html: string) => html.replace(/<[^>]+>/g, " ").replace(/&#x27;/g, "'").replace(/\s+/g, " ");

describe("Control › Señales › Duración en pantalla", () => {
  const html = pintar(CORTE);
  const visible = texto(html);

  it("nombres sin punto medio y distritos legibles", () => {
    expect(visible).not.toContain("·");
    expect(visible).toContain("P597, Vargas Quispe Ana");
    expect(visible).toContain("San Juan de Miraflores");
    expect(visible).not.toContain("SAN JUAN DE MIRAFLORES");
  });

  it("sin abreviaturas crípticas ni mezcla de signos", () => {
    expect(visible).not.toMatch(/\d+ N, \d+ C, \d+ MC/);
    expect(visible).not.toMatch(/>=|≥|&lt;|&gt;/);
  });

  it("concuerda en número y declara la ventana de todo el campo", () => {
    expect(visible).not.toMatch(/\b1 muy cortas\b|\b1 cortas\b/);
    expect(visible).toContain("Del 13 jun al 28 jun, 16 días con envíos");
    expect(visible).toContain("35 con duración");
  });

  it("cada estado con su cifra y su parte del total", () => {
    expect(visible).toMatch(/Normal 5 min o más 32 \(91\.4 %\)/);
    expect(visible).toMatch(/Corta 2 a 5 min 2 \(5\.7 %\)/);
    expect(visible).toMatch(/Muy corta Menos de 2 min 1 \(2\.9 %\)/);
  });

  it("no pinta el aviso de calidad de campo ni la frase que explica la vista", () => {
    expect(visible).not.toContain("Falta declarar quién recolecta");
    expect(visible).not.toContain("mientras el campo sigue abierto");
  });

  it("un solo dueño del desplazamiento: ningún marco con scroll propio", () => {
    for (const heredado of ["mon-duration-scroll-area", "mon-duration-review-scroll", "mon-duration-enumerator-scroll", "mon-duration-daily-rows"]) {
      expect(html).not.toContain(heredado);
    }
    // El rótulo con definición recibe el foco, y no es un marco con scroll.
    expect(html.replace(/<span class="pulso-termino"[^>]*>/g, "")).not.toMatch(/tabIndex|tabindex="0"/);
  });

  it("el código del caso es un botón con nombre accesible", () => {
    expect(html).toContain('aria-label="Abrir el caso caso0042 en la Bandeja"');
  });

  it("sin respuestas, el vacío dentro de su bloque", () => {
    expect(texto(pintar({ response_audit: [] } as unknown as MonitoreoTerritorialDashboard))).toContain("Sin respuestas en el corte");
  });
});
