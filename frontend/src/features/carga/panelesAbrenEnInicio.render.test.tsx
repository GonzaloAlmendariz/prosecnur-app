// @vitest-environment happy-dom
// "Mapa de bases" y "Segmentos de cruce" usan `foco` para lo suyo (una base, un segmento). Se abren desde
// Equivalencias y Variables, donde `foco` es la fila elegida: con ella decían 'El estudio no tiene un segmento "5"'.
import { act, type ReactElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MapaBasesBoton } from "./MapaBasesPanel";
import { SegmentosBoton } from "./segmentos/SegmentosPanel";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let caja: HTMLDivElement;
let raiz: Root;

beforeEach(() => {
  caja = document.body.appendChild(document.createElement("div"));
  raiz = createRoot(caja);
});

afterEach(() => {
  act(() => raiz.unmount());
  caja.remove();
});

function Direccion() {
  return <output>{useLocation().search}</output>;
}

const alAbrir = (boton: ReactElement) => {
  act(() => raiz.render(
    <MemoryRouter initialEntries={["/carga?pestana=equivalencias&foco=5"]}>
      {boton}
      <Direccion />
    </MemoryRouter>,
  ));
  act(() => caja.querySelector("button")!.click());
  return caja.querySelector("output")!.textContent;
};

describe("con una fila elegida, el panel abre en su inicio", () => {
  it("Segmentos de cruce", () => {
    expect(alAbrir(<SegmentosBoton />)).toBe("?pestana=equivalencias&panel=segmentos");
  });

  it("Mapa de bases", () => {
    expect(alAbrir(<MapaBasesBoton />)).toBe("?pestana=equivalencias&panel=mapa-bases");
  });
});
