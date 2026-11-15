// @vitest-environment happy-dom
// A10: el cuerpo de la mesa es parada de tabulador solo cuando desborda. Un cuerpo que no se desplaza no tiene nada
// que hacer con el teclado: con tabIndex fijo y su anillo de foco, el tabulador se detenía en una caja muda.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { PanelDeMesa } from "./PanelDeMesa";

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

function medidas(el: HTMLElement, scrollHeight: number, clientHeight: number, overflowY = "auto") {
  el.style.overflowY = overflowY;
  Object.defineProperty(el, "scrollHeight", { configurable: true, get: () => scrollHeight });
  Object.defineProperty(el, "clientHeight", { configurable: true, get: () => clientHeight });
}

const cuerpo = () => host.querySelector<HTMLElement>(".pulso-panel-de-mesa-cuerpo")!;

function avisarCambioDeTamano() {
  act(() => {
    for (const o of observadores) {
      if (o.elementos.length) o.cb([], {} as ResizeObserver);
    }
  });
}

describe("PanelDeMesa: parada de tabulador del cuerpo (A10)", () => {
  test("sin desborde el cuerpo no entra al orden de tabulación", () => {
    act(() => root.render(<PanelDeMesa zona="lista" titulo="Cola"><p>Una fila</p></PanelDeMesa>));
    medidas(cuerpo(), 200, 200);
    avisarCambioDeTamano();
    expect(cuerpo().hasAttribute("tabindex")).toBe(false);
    // Sigue siendo una región con nombre.
    expect(cuerpo().getAttribute("role")).toBe("region");
    expect(cuerpo().getAttribute("aria-label")).toBe("Cola");
  });

  test("cuando el contenido desborda, el cuerpo se vuelve parada de tabulador; si deja de desbordar, la pierde", () => {
    act(() => root.render(<PanelDeMesa zona="lista" titulo="Cola"><p>Muchas filas</p></PanelDeMesa>));
    medidas(cuerpo(), 900, 300);
    avisarCambioDeTamano();
    expect(cuerpo().getAttribute("tabindex")).toBe("0");
    medidas(cuerpo(), 300, 300);
    avisarCambioDeTamano();
    expect(cuerpo().hasAttribute("tabindex")).toBe(false);
  });

  test("un cuerpo que cede el scroll a otro dueño (overflow visible) no es parada aunque su contenido sea alto", () => {
    act(() => root.render(<PanelDeMesa zona="archivos" titulo="Archivos"><p>Lista larga</p></PanelDeMesa>));
    medidas(cuerpo(), 900, 300, "visible");
    avisarCambioDeTamano();
    expect(cuerpo().hasAttribute("tabindex")).toBe(false);
  });

  test("observa el cuerpo y su contenido para re-evaluar", () => {
    act(() => root.render(<PanelDeMesa zona="lista" titulo="Cola"><p>Fila</p></PanelDeMesa>));
    const vigilados = observadores.flatMap((o) => o.elementos);
    expect(vigilados).toContain(cuerpo());
    expect(vigilados).toContain(cuerpo().firstElementChild);
  });
});
