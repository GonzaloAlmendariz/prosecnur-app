// @vitest-environment happy-dom
/**
 * W5 (16 nov 2026): en Modelo › Metas el rótulo con el selector de sub-vistas estaba dentro de la primera tarjeta en
 * Cobertura y en la cabecera de la página en Manzanas (24 px de salto en cada eje, y la pastilla deslizante perdía
 * la continuidad). Las dos sub-vistas lo pintan ahora en el mismo lugar, una sola vez.
 */
import type { ReactElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { llevaRotuloEnLaPestana, subvistasDePestana } from "../navegacion/direccionTerritorial";
import { RotuloDePestanaProvider, type RotuloDePestanaValor } from "../navegacion/RotuloDePestana";
import { ManzanasDeMetas } from "./ManzanasDeMetas";
import { MetasTab } from "./MetasTab";

const REPORTS = {
  selected_block_context: { default_block_id: "t1" },
  route_quota_marginals: { blocks: [] },
  route_sheet: { assignments: [] },
  route_blocks: [
    { id_manzana: "t1", ubigeo: "150135", distrito: "SAN MARTIN DE PORRES", zona: "063", manzana: "0590", tipo_manzana: "titular", hoja_num: 1, rango_inicio: 1, rango_fin: 8, meta: 8, validas: 6, revision: 1, no_defendibles: 0, avance_pct: 75, brecha: 2 },
    { id_manzana: "t2", ubigeo: "150103", distrito: "ATE", zona: "011", manzana: "0101", tipo_manzana: "titular", hoja_num: 2, rango_inicio: 9, rango_fin: 16, meta: 8, validas: 2, revision: 0, no_defendibles: 0, avance_pct: 25, brecha: 6 },
  ],
} as unknown as MonitoreoTerritorialDashboard;

const rotulo = (panel: string | null): RotuloDePestanaValor => ({
  antetitulo: "Modelo",
  titulo: "Metas y muestra",
  subvistas: subvistasDePestana("modelo", "metas", panel),
  panel,
  onSubvista: () => undefined,
});

function pintar(panel: string | null, vista: ReactElement): HTMLElement {
  const ruta = `/monitoreo?modo=territorial&seccion=modelo&pestana=metas${panel ? `&panel=${panel}` : ""}`;
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(
    <MemoryRouter initialEntries={[ruta]}>
      <RotuloDePestanaProvider valor={rotulo(panel)}>{vista}</RotuloDePestanaProvider>
    </MemoryRouter>,
  );
  return host;
}

/** Dónde vive el selector: la cadena de clases desde la sección de la vista hasta él. */
function lugarDelSelector(host: HTMLElement): string {
  const selectores = host.querySelectorAll('[role="radiogroup"][aria-label="Vista de la pestaña"]');
  expect(selectores).toHaveLength(1);
  const selector = selectores[0] as HTMLElement;
  const tarjeta = selector.closest(".pulso-panel");
  // Es la primera tarjeta de la vista, y el selector va en su antetítulo.
  expect(tarjeta).toBe(host.querySelector(".mon-mod .pulso-panel"));
  expect(selector.closest(".pulso-panel-heading > .pulso-section-eyebrow")).not.toBeNull();
  const cadena: string[] = [];
  for (let nodo: HTMLElement | null = selector; nodo && nodo !== tarjeta; nodo = nodo.parentElement) {
    cadena.unshift([...nodo.classList].filter((clase) => clase.startsWith("pulso-") || clase.startsWith("mon-ter-")).join("."));
  }
  return cadena.join(" > ");
}

describe("Modelo › Metas: el rótulo con el selector, en el mismo lugar en las dos sub-vistas", () => {
  it("la página no pone su cabecera en ninguna de las dos", () => {
    expect(llevaRotuloEnLaPestana({ seccion: "modelo", pestana: "metas", panel: null })).toBe(true);
    expect(llevaRotuloEnLaPestana({ seccion: "modelo", pestana: "metas", panel: "manzanas" })).toBe(true);
  });

  it("Cobertura y Manzanas pintan un solo selector, en el antetítulo de su primera tarjeta", () => {
    const cobertura = lugarDelSelector(pintar(null, <MetasTab reports={REPORTS} state={null} phase="field" />));
    const manzanas = lugarDelSelector(pintar("manzanas", <ManzanasDeMetas reports={REPORTS} state={null} phase="field" />));
    expect(manzanas).toBe(cobertura);
  });

  it("sin manzanas en la ruta, el vacío también lleva el selector para volver a Cobertura", () => {
    const host = pintar("manzanas", <ManzanasDeMetas reports={{ route_blocks: [] } as unknown as MonitoreoTerritorialDashboard} state={null} phase="field" />);
    expect(host.querySelectorAll('[role="radiogroup"]')).toHaveLength(1);
  });
});
