/**
 * Modelo › Metas › Manzanas montada desde su punto de entrada (`TerritorialModelWorkbench`
 * con la pestaña interna `tabla`). Antes pintaba el id del formulario y de su versión en la
 * cabecera, rótulos del motor ("Asignaciones hoja 0 filas", "Cuotas requeridas No disponible")
 * y un acordeón que montaba y desmontaba su cuerpo sin transición.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it } from "vitest";
import { monitoreoScopeCache } from "../../../core/reportScopeCache";
import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { TerritorialModelWorkbench } from "../TerritorialModelWorkbench";

const ASSET = "aT5qpJ937NmUro9AzgBXaA";
const VERSION = "veUI4MNVzRk8dXyQwPq2Lm";

const REPORTS = {
  source_coherence: { asset_uid: ASSET, asset_name: "Perú 2026 encuesta de hogares", version_id: VERSION },
  selected_block_context: { default_block_id: "t1" },
  route_quota_marginals: { blocks: [] },
  route_sheet: { assignments: [] },
  route_blocks: [
    { id_manzana: "t1", ubigeo: "150135", distrito: "SAN MARTIN DE PORRES", zona: "063", manzana: "0590", tipo_manzana: "titular", territorio_muestral: "150135-00063", hoja_num: 1, rango_inicio: 1, rango_fin: 8, meta: 8, validas: 6, revision: 1, no_defendibles: 0, avance_pct: 75, brecha: 2 },
    { id_manzana: "r1", ubigeo: "150135", distrito: "SAN MARTIN DE PORRES", zona: "063", manzana: "0601", tipo_manzana: "reemplazo", titular_id_manzana: "t1", titular_hoja_num: 1, replacement_order: 1, meta: 8, validas: 0, revision: 0, no_defendibles: 0, avance_pct: 0, brecha: 8 },
    { id_manzana: "t2", ubigeo: "150103", distrito: "ATE", zona: "011", manzana: "0101", tipo_manzana: "titular", hoja_num: 2, rango_inicio: 9, rango_fin: 16, meta: 8, validas: 2, revision: 0, no_defendibles: 0, avance_pct: 25, brecha: 6 },
  ],
} as unknown as MonitoreoTerritorialDashboard;

const STATE = {
  config: { territorial: { phase_sources: { field: { source_id: "kobo-campo", asset_uid: ASSET } } } },
  sources: [{ id: "kobo-campo", kind: "kobo", label: "Perú 2026 encuesta de hogares", enabled: true, asset_uid: ASSET }],
} as unknown as MonitoreoState;

function pintar(foco = "") {
  const ruta = `/monitoreo?modo=territorial&seccion=modelo&pestana=metas&panel=manzanas${foco ? `&foco=${foco}` : ""}`;
  return renderToStaticMarkup(
    <MemoryRouter initialEntries={[ruta]}>
      <TerritorialModelWorkbench pestanaActiva="tabla" phase="field" reports={REPORTS} state={STATE} onReload={() => undefined} />
    </MemoryRouter>,
  );
}

describe("Modelo › Metas › Manzanas", () => {
  it("monta la vista del kit de Modelo con su readiness", () => {
    const html = pintar();
    expect(html).toContain('data-audit-ready="monitoreo-territorial-modelo-manzanas"');
    expect(html).toContain("mon-mod mon-mzm");
    expect(html).toContain("UMP titulares");
    expect(html).toContain("Ficha de la manzana");
    expect(html).not.toContain("mon-territorial-route-workbench");
  });

  it("no muestra identificadores internos ni rótulos del motor", () => {
    const html = pintar();
    expect(html).not.toContain(ASSET);
    expect(html).not.toContain(VERSION);
    expect(html).not.toContain("Asignaciones hoja");
    expect(html).not.toContain("Cuotas requeridas");
    expect(html).not.toContain("No disponible");
    expect(html).not.toContain("S/D");
    expect(html).not.toContain("SAN MARTIN DE PORRES");
    expect(html).toContain("Fuente: Perú 2026 encuesta de hogares (Campo)");
    expect(html).not.toContain("150135-00063");
    expect(html).not.toContain("En observación");
  });

  it("la insignia de la manzana es una pastilla propia, no un chip de estado estirado", () => {
    const html = pintar();
    expect(html).not.toContain("pulso-estado-chip");
    expect(html).toMatch(/<div class="mon-mzm-ficha-cabeza"><span class="mon-mzm-insignia" data-reemplazo="false">Titular<\/span><strong class="mon-mzm-ficha-lugar">Mz 0590, zona 063<\/strong><\/div>/);
  });

  it("el acordeón deja el cuerpo montado para animar su apertura y la fila entera es el botón", () => {
    const html = pintar();
    expect(html.match(/class="mon-mzm-cuerpo"/g)).toHaveLength(2);
    expect(html).toMatch(/<li class="mon-mzm-ump" data-abierta="true" data-elegida="true"><button[^>]*class="mon-mzm-fila"[^>]*aria-expanded="true"/);
    expect(html).toMatch(/<li class="mon-mzm-ump" data-abierta="false" data-elegida="false"><button[^>]*class="mon-mzm-fila"[^>]*aria-expanded="false"/);
    expect(html).not.toContain('data-entra="llena"');
  });

  it("la manzana elegida es el foco de la dirección", () => {
    const html = pintar("r1");
    expect(html).toContain("Reemplazo de UMP 1");
    expect(html).toMatch(/aria-current="true"[^>]*>.*?Mz 0601/s);
  });

  afterEach(() => monitoreoScopeCache.clear());

  it("con el corte de avance (sin route_blocks) toma el corte de ruta de la caché", () => {
    const avance = { ...REPORTS, report_scope: "advance_summary", route_blocks: [], map: { blocks: [] }, block_progress: [REPORTS.route_blocks?.[2]] } as unknown as MonitoreoTerritorialDashboard;
    monitoreoScopeCache.putTerritorialState({ ...STATE, dashboard: { territorial_reports: { ...REPORTS, report_scope: "route_summary", active_route_phase: "field" } } } as unknown as MonitoreoState);
    const html = renderToStaticMarkup(
      <MemoryRouter initialEntries={["/monitoreo?modo=territorial&seccion=modelo&pestana=metas&panel=manzanas"]}>
        <TerritorialModelWorkbench pestanaActiva="tabla" phase="field" reports={avance} state={STATE} onReload={() => undefined} />
      </MemoryRouter>,
    );
    expect(html).toContain("2 titulares, 1 reemplazo");
  });
});
