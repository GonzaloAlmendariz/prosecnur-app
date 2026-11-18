// @vitest-environment happy-dom
/**
 * Llegada del gráfico: plotly-chart.css lo funde mientras `data-audit-ready` pasa de "false" a "true". Para que
 * un cambio de datos de un gráfico ya pintado no parpadee, la marca no vuelve a "false" mientras Plotly redibuja.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

const plotly = vi.hoisted(() => ({
  react: vi.fn(),
  purge: vi.fn(),
  Plots: { resize: vi.fn() },
}));
vi.mock("plotly.js-dist-min", () => ({ ...plotly, default: plotly }));

import { PlotlyChart } from "./PlotlyChart";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  plotly.react.mockReset();
});

const marca = () => host.querySelector(".dash-plotly-chart")?.getAttribute("data-audit-ready");
const flush = () => act(async () => { await new Promise((r) => setTimeout(r, 0)); });

describe("PlotlyChart se funde solo en el primer pintado", () => {
  test("un cambio de datos con el gráfico ya pintado no vuelve a ocultarlo", async () => {
    const terminar: Array<() => void> = [];
    plotly.react.mockImplementation(() => new Promise<void>((resolve) => { terminar.push(resolve); }));
    act(() => root.render(<PlotlyChart data={[{ type: "bar", y: [1, 2] }]} />));
    await flush();
    expect(marca()).toBe("false");
    await act(async () => { terminar[0]?.(); });
    await flush();
    expect(marca()).toBe("true");

    act(() => root.render(<PlotlyChart data={[{ type: "bar", y: [3, 4] }]} />));
    await flush();
    expect(plotly.react).toHaveBeenCalledTimes(2);
    // Plotly sigue redibujando y la marca no regresa a "false".
    expect(marca()).toBe("true");
    await act(async () => { terminar[1]?.(); });
    await flush();
    expect(marca()).toBe("true");
  });
});
