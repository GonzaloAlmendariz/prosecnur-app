import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MonitoreoConfig } from "../../../../../api/monitoreo";
import { UmbralesTerritoriales } from "./UmbralesTerritoriales";

describe("Insumos › Reglas territorial: umbrales editables (R4)", () => {
  it("muestra los cuatro umbrales con los valores guardados y unidades", () => {
    const config = { territorial: { geo_thresholds_m: { cerca: 120, revision: 250 }, max_duration_seconds: 5400, high_age_review: 90 } } as unknown as MonitoreoConfig;
    const html = renderToStaticMarkup(<UmbralesTerritoriales config={config} onStateChange={() => undefined} />);
    for (const texto of ["GPS cerca de su manzana hasta", "GPS en revisión hasta", "Duración larga desde", "Edad a revisar desde", "Guardar umbrales"]) {
      expect(html).toContain(texto);
    }
    expect(html).toContain('value="120"');
    expect(html).toContain('value="250"');
    expect(html).toContain('value="90"');
    // 5400 s son 90 min
    expect(html.match(/value="90"/g)).toHaveLength(2);
  });

  it("sin config usa los valores por defecto del motor", () => {
    const html = renderToStaticMarkup(<UmbralesTerritoriales config={null} />);
    expect(html).toContain('value="150"');
    expect(html).toContain('value="300"');
    expect(html).toContain('value="120"');
    expect(html).toContain('value="95"');
  });
});
