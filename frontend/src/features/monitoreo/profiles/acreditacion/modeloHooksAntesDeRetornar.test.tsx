// @vitest-environment happy-dom
// Mata: AcreditacionModelWorkbench declaraba sus hooks después de tres returns tempranos. Con el componente montado,
// ir de "casos" a "resumen" dejaba hooks sin llamar entre dos renders; React 19 lo marca como error interno y el
// estado de la pestaña queda a merced del orden de los hooks.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { MonitoreoAcreditacion } from "../../../../api/monitoreo";
import { AcreditacionModelWorkbench } from "./AcreditacionMonitoreoPage";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const acreditacion: MonitoreoAcreditacion = {
  enabled: true,
  modo_trabajo: "seguimiento_campo",
  estudio: { id: "e1", titulo: "Estudio", cliente: "", macro_familia: "", creado_desde_calc_muestra: false },
  componentes: [],
  plan_refuerzo: "",
  aprobacion_metodologica: false,
  cierre_at: "",
  dashboard: { cards: [], alertas: [], cierre_habilitado: false, bloqueos: 0 },
};

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const dibujar = (activeTab: "resumen" | "casos") =>
  act(() => root.render(createElement(AcreditacionModelWorkbench, {
    acreditacion, activeTab, saving: false, actionStatus: null, reports: null, state: null,
  })));

describe("Modelo de acreditación", () => {
  it("cambiar de pestaña con el componente montado no cambia el número de hooks", () => {
    const errores = vi.spyOn(console, "error").mockImplementation(() => undefined);
    dibujar("resumen");
    dibujar("casos");
    expect(() => dibujar("resumen")).not.toThrow();
    // Con los hooks detrás de un return, React 19 avisa "Internal React error: Expected static flag was missing".
    expect(errores.mock.calls.map((c) => String(c[0]))).toEqual([]);
  });
});
