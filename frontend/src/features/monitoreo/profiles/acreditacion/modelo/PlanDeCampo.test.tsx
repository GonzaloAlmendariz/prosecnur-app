import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { MonitoreoConfig } from "../../../../../api/client";
import { PlanDeCampo } from "./PlanDeCampo";
import type { ModeloDeVentana } from "./ventanaModelo";

const VENTANA = { desde: "2026-05-25", hasta: "2026-07-05", diasDelCampo: 42, diasConEfectivas: 23 } as unknown as ModeloDeVentana;

describe("Modelo › Ventana de campo, plan de campo", () => {
  it("sin plan guardado no compara contra la semana por omisión", () => {
    const html = renderToStaticMarkup(<PlanDeCampo config={{ strategy_phases: [] } as unknown as MonitoreoConfig} ventana={VENTANA} />);
    expect(html).toContain("Sin declarar");
    expect(html).toContain("Se declara con los campos de abajo");
    expect(html).not.toContain("Ejecutado");
  });

  it("con plan guardado muestra solo lo declarado, sin comparar con el campo", () => {
    const config = { strategy_phases: [{ id: "x", start_week: 1, end_week: 2, start_date: "2026-05-25", end_date: "2026-06-07" }] } as unknown as MonitoreoConfig;
    const html = renderToStaticMarkup(<PlanDeCampo config={config} ventana={VENTANA} />);
    expect(html).toContain("Plan");
    expect(html).not.toMatch(/Fuera del plan|Dentro del plan|Ejecutado/);
  });
});
