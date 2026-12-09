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
    expect(html).toContain("Falta declarar el plan");
    expect(html).not.toContain("Fuera del plan");
  });

  it("con plan guardado más corto que el campo, avisa", () => {
    const config = { strategy_phases: [{ id: "x", start_week: 1, end_week: 2, start_date: "2026-05-25", end_date: "2026-06-07" }] } as unknown as MonitoreoConfig;
    const html = renderToStaticMarkup(<PlanDeCampo config={config} ventana={VENTANA} />);
    expect(html).toContain("Fuera del plan");
  });
});
