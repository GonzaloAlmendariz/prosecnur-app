// @vitest-environment happy-dom
// G9: a 1024 la píldora de "Gráficos" tapaba el final de "Analítica" en reposo. El deslizador se recalcula cuando
// cambia el ancho del contenedor (ResizeObserver), y una medida tomada mientras el chrome entra escalado no deja la
// píldora corrida: la geometría se lleva a píxeles de layout.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { GlidingTabList, computeGlidingIndicatorGeometry } from "./GlidingTabList";

describe("geometría con el contenedor escalado", () => {
  test("una medida durante una entrada con scale(0.98) da la misma píldora que en reposo", () => {
    const enReposo = computeGlidingIndicatorGeometry(
      { left: 100, top: 10, width: 500, height: 40 },
      { left: 480, top: 13, width: 100, height: 34 },
      { scrollLeft: 0, scrollTop: 0, clientLeft: 0, clientTop: 0, offsetWidth: 500, offsetHeight: 40 },
    );
    // El mismo rail al 98 %, escalado desde su centro: los rects salen 2 % más cortos y corridos.
    const k = 0.98;
    const escalado = computeGlidingIndicatorGeometry(
      { left: 100 + 250 * (1 - k), top: 10 + 20 * (1 - k), width: 500 * k, height: 40 * k },
      { left: 100 + 250 * (1 - k) + 380 * k, top: 10 + 20 * (1 - k) + 3 * k, width: 100 * k, height: 34 * k },
      { scrollLeft: 0, scrollTop: 0, clientLeft: 0, clientTop: 0, offsetWidth: 500, offsetHeight: 40 },
    );
    expect(escalado.x).toBeCloseTo(enReposo.x, 6);
    expect(escalado.width).toBeCloseTo(enReposo.width, 6);
    expect(escalado.y).toBeCloseTo(enReposo.y, 6);
    expect(escalado.height).toBeCloseTo(enReposo.height, 6);
  });
});

type Observado = { cb: ResizeObserverCallback; elementos: Element[] };
const observadores: Observado[] = [];
class ResizeObserverFalso {
  private registro: Observado;
  constructor(cb: ResizeObserverCallback) {
    this.registro = { cb, elementos: [] };
    observadores.push(this.registro);
  }
  observe(el: Element) { this.registro.elementos.push(el); }
  unobserve() {}
  disconnect() { this.registro.elementos = []; }
}

let host: HTMLDivElement;
let root: Root;
let original: typeof ResizeObserver | undefined;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  original = globalThis.ResizeObserver;
  (globalThis as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverFalso;
  observadores.length = 0;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  (globalThis as { ResizeObserver: unknown }).ResizeObserver = original;
});

function rect(left: number, width: number): DOMRect {
  return { left, top: 0, right: left + width, bottom: 34, width, height: 34, x: left, y: 0, toJSON: () => ({}) } as DOMRect;
}

describe("GlidingTabList: el ancho del contenedor cambia", () => {
  test("al acortarse el contenedor la píldora vuelve a medirse sobre la sección activa", async () => {
    act(() =>
      root.render(
        <div className="contenedor">
          <GlidingTabList activeKey="graficos" mode="nav" snapOnLayoutChange>
            <a href="#a" data-gliding-key="analitica">Analítica</a>
            <a href="#g" data-gliding-key="graficos">Gráficos</a>
          </GlidingTabList>
        </div>,
      ),
    );
    const rail = host.querySelector<HTMLElement>(".pulso-gliding-tab-list")!;
    const graficos = host.querySelector<HTMLElement>('[data-gliding-key="graficos"]')!;
    const indicador = () => host.querySelector<HTMLElement>(".pulso-gliding-tab-indicator")!;
    rail.getBoundingClientRect = () => rect(0, 600);
    graficos.getBoundingClientRect = () => rect(480, 100);
    // Primera medida a 1366.
    act(() => { for (const o of observadores) if (o.elementos.length) o.cb([], {} as ResizeObserver); });
    expect(indicador().style.getPropertyValue("--pulso-glide-x")).toBe("480px");

    // El contenedor se acorta (1024): los ítems se recolocan sin cambiar su propio tamaño.
    graficos.getBoundingClientRect = () => rect(380, 100);
    const contenedor = host.querySelector(".contenedor")!;
    const vigilados = observadores.flatMap((o) => o.elementos);
    expect(vigilados, "el contenedor del rail también se vigila").toContain(contenedor);
    act(() => { for (const o of observadores) if (o.elementos.includes(contenedor)) o.cb([], {} as ResizeObserver); });
    expect(indicador().style.getPropertyValue("--pulso-glide-x")).toBe("380px");
  });
});
