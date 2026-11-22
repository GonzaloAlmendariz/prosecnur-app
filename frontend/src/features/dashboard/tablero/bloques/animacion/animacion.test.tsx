// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { CifraQueCuenta } from "./CifraQueCuenta";
import { RellenoAnimado } from "./RellenoAnimado";

let host: HTMLDivElement;
let root: Root;
let reloj = 0;
let cuadros: FrameRequestCallback[] = [];
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
  reloj = 0;
  cuadros = [];
  vi.spyOn(performance, "now").mockImplementation(() => reloj);
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => { cuadros.push(f); return cuadros.length; });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const avanzar = (ms: number) => act(() => {
  reloj += ms;
  const pendientes = cuadros;
  cuadros = [];
  for (const f of pendientes) f(reloj);
});
const texto = () => host.querySelector("[aria-hidden='true']")?.textContent ?? host.textContent;
const pct = (n: number) => `${(n * 100).toFixed(1)} %`;

describe("cifra que cuenta", () => {
  it("de 40 % a 60 % pasa por valores intermedios sin bajar de 40 y termina en 60; el nombre accesible es el final", () => {
    act(() => root.render(<CifraQueCuenta valor={0.4} formato={pct} reducido={false} />));
    expect(texto()).toBe("40.0 %");
    act(() => root.render(<CifraQueCuenta valor={0.6} formato={pct} reducido={false} />));
    const vistos: number[] = [];
    for (let i = 0; i < 12; i += 1) {
      avanzar(40);
      vistos.push(Number.parseFloat(texto() ?? "0"));
    }
    expect(Math.min(...vistos)).toBeGreaterThanOrEqual(40);
    expect(vistos.some((v) => v > 40 && v < 60)).toBe(true);
    expect(vistos.at(-1)).toBe(60);
    expect(host.querySelector(".tb-cifra-cuenta")?.getAttribute("aria-label")).toBe("60.0 %");
  });

  it("una cifra que se oculta no cuenta: muestra su estado sin valor de inmediato", () => {
    act(() => root.render(<CifraQueCuenta valor={0.4} formato={pct} sinValor="Menos de 5 casos" reducido={false} />));
    act(() => root.render(<CifraQueCuenta valor={null} formato={pct} sinValor="Menos de 5 casos" reducido={false} />));
    expect(host.textContent).toBe("Menos de 5 casos");
    act(() => root.render(<CifraQueCuenta valor={0.7} formato={pct} sinValor="Menos de 5 casos" reducido={false} />));
    expect(texto()).toBe("70.0 %");
  });

  it("con movimiento reducido salta al valor final", () => {
    act(() => root.render(<CifraQueCuenta valor={0.4} formato={pct} reducido />));
    act(() => root.render(<CifraQueCuenta valor={0.6} formato={pct} reducido />));
    expect(texto()).toBe("60.0 %");
    expect(cuadros).toHaveLength(0);
  });
});

describe("relleno de barra", () => {
  it("se dibuja con transform (variable --tb-relleno) y no se desmonta al cambiar el valor", () => {
    act(() => root.render(<RellenoAnimado proporcion={0.4} />));
    const antes = host.querySelector(".tb-relleno-animado");
    act(() => root.render(<RellenoAnimado proporcion={0.65} />));
    const despues = host.querySelector<HTMLElement>(".tb-relleno-animado");
    expect(despues).toBe(antes);
    expect(despues?.style.getPropertyValue("--tb-relleno")).toBe("0.65");
    expect(despues?.getAttribute("style") ?? "").not.toMatch(/width/);
  });
});
