// @vitest-environment happy-dom
/**
 * Q13: al cambiar de filtro, la cifra y su base cambian en el mismo cuadro. Antes la base saltaba a la nueva en el
 * primer cuadro mientras la cifra seguía en la vieja y contaba 300 ms con la base ya cambiada.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { useCifraConSuBase } from "./useCifraQueCuenta";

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
  vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => {
    cuadros.push(f);
    return cuadros.length;
  });
  vi.stubGlobal("cancelAnimationFrame", () => undefined);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const avanzar = (ms: number) =>
  act(() => {
    reloj += ms;
    const pendientes = cuadros;
    cuadros = [];
    for (const f of pendientes) f(reloj);
  });

function Prueba({ valor, base, reducido = false, texto }: { valor: number | null; base: string; reducido?: boolean; texto?: (n: number) => string }) {
  const c = useCifraConSuBase(valor, base, reducido, texto);
  return (
    <p>
      <b>{c.mostrado === null ? "-" : (texto ?? String)(c.mostrado)}</b>
      <i>{c.junto}</i>
    </p>
  );
}

const leer = () => ({ cifra: host.querySelector("b")?.textContent ?? "", base: host.querySelector("i")?.textContent ?? "" });

describe("cifra y base al cambiar de filtro (Q13)", () => {
  it("en ningún cuadro se ve la base nueva con la cifra vieja ni la cifra nueva con la base vieja", () => {
    act(() => root.render(<Prueba valor={0.574} base="Base: 612 casos" />));
    act(() => root.render(<Prueba valor={0.535} base="Base: 256 casos" />));
    const vistos = [leer()];
    for (let i = 0; i < 12; i += 1) {
      avanzar(40);
      vistos.push(leer());
    }
    for (const v of vistos) {
      if (v.base === "Base: 256 casos") expect(v.cifra).toBe("0.535");
      else {
        expect(v.base).toBe("Base: 612 casos");
        expect(v.cifra).not.toBe("0.535");
      }
    }
    expect(vistos[0]).toEqual({ cifra: "0.574", base: "Base: 612 casos" });
    expect(vistos.at(-1)).toEqual({ cifra: "0.535", base: "Base: 256 casos" });
  });

  it("con la cifra redondeada, la base cambia en el cuadro en que la cifra ya se escribe como la final", () => {
    const pct = (n: number) => `${(n * 100).toFixed(1)} %`;
    act(() => root.render(<Prueba valor={0.574} base="Base: 612 casos" texto={pct} />));
    act(() => root.render(<Prueba valor={0.535} base="Base: 256 casos" texto={pct} />));
    const vistos = [leer()];
    for (let i = 0; i < 12; i += 1) {
      avanzar(25);
      vistos.push(leer());
    }
    for (const v of vistos) expect(v.cifra === "53.5 %").toBe(v.base === "Base: 256 casos");
    expect(vistos.at(-1)).toEqual({ cifra: "53.5 %", base: "Base: 256 casos" });
  });

  it("con movimiento reducido, las dos cambian juntas antes de pintar", () => {
    act(() => root.render(<Prueba valor={0.574} base="Base: 612 casos" reducido />));
    act(() => root.render(<Prueba valor={0.535} base="Base: 256 casos" reducido />));
    expect(leer()).toEqual({ cifra: "0.535", base: "Base: 256 casos" });
  });

  it("si solo cambia la base, cambia enseguida", () => {
    act(() => root.render(<Prueba valor={0.5} base="Base: 612 casos" />));
    act(() => root.render(<Prueba valor={0.5} base="Base: 600 casos" />));
    expect(leer()).toEqual({ cifra: "0.5", base: "Base: 600 casos" });
  });
});
