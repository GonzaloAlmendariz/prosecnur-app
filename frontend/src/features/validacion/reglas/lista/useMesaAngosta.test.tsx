// @vitest-environment happy-dom
// X5 (H4): la mesa de Reglas cambia de régimen al cambiar el ancho sin recargar.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { useMesaAngosta } from "./useMesaAngosta";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLElement;
let root: Root;
let ancho = 1300;

beforeEach(() => {
  ancho = 1300;
  host = document.createElement("div");
  host.className = "pulso-mesa-pestana-superficie";
  host.getBoundingClientRect = () => ({ width: ancho, height: 600, top: 0, left: 0, right: ancho, bottom: 600, x: 0, y: 0, toJSON: () => ({}) });
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function Mesa() {
  const { marca, angosta } = useMesaAngosta();
  return <span ref={marca} data-angosta={angosta ? "si" : "no"} />;
}

const regimen = () => host.querySelector("[data-angosta]")?.getAttribute("data-angosta");

describe("useMesaAngosta", () => {
  it("pasa a angosta al achicar la ventana y vuelve a ancha al agrandarla, sin volver a montar", () => {
    act(() => root.render(<Mesa />));
    expect(regimen()).toBe("no");
    ancho = 922;
    act(() => window.dispatchEvent(new Event("resize")));
    expect(regimen()).toBe("si");
    ancho = 1300;
    act(() => window.dispatchEvent(new Event("resize")));
    expect(regimen()).toBe("no");
  });

  it("carga fresca en una superficie angosta", () => {
    ancho = 922;
    act(() => root.render(<Mesa />));
    expect(regimen()).toBe("si");
  });
});
