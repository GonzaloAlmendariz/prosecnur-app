// @vitest-environment happy-dom
/**
 * Q13: el tramo angosto de una escala (menos de 7 %) quedaba sin cifra aunque, en un bloque ancho, la cifra cabía. Lleva
 * su cifra si la pista medida dice que cabe; sin medida, o si no cabe, no se escribe (sigue en el título del tramo).
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cifraConPorcentaje, TramosApilados, type Tramo } from "./TramosApilados";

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
  vi.restoreAllMocks();
});

const tramo = (clave: string, proporcion: number, siCabe = false): Tramo => ({
  clave,
  proporcion,
  cifra: cifraConPorcentaje(String(Math.round(proporcion * 100))),
  siCabe,
  claro: false,
  estilo: {},
  titulo: `${clave}: ${Math.round(proporcion * 100)} %`,
});

const visibles = () => [...host.querySelectorAll<HTMLElement>(".tb-tramo-cifra")].map((c) => c.dataset.visible);

describe("cifra del tramo angosto (Q13)", () => {
  it("sin medida, el tramo angosto no escribe su cifra y los demás sí", () => {
    act(() => root.render(<TramosApilados grupoQa="prueba" tramos={[tramo("a", 0.6), tramo("b", 0.35), tramo("c", 0.05, true)]} />));
    expect(visibles()).toEqual(["si", "si", "no"]);
  });

  it("con la pista medida, el tramo angosto lleva su cifra si cabe", () => {
    // Pista de 900 px: el 5 % mide 45 px y la cifra, 20 px más su aire.
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("tb-tramos") ? 900 : this.classList.contains("tb-tramo-cifra-txt") ? 20 : 0;
    });
    act(() => root.render(<TramosApilados grupoQa="prueba" tramos={[tramo("a", 0.6), tramo("b", 0.35), tramo("c", 0.05, true)]} />));
    expect(visibles()).toEqual(["si", "si", "si"]);
  });

  it("con la pista medida, si no cabe sigue sin cifra", () => {
    // Pista de 300 px: el 5 % mide 15 px, menos que la cifra.
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockImplementation(function (this: HTMLElement) {
      return this.classList.contains("tb-tramos") ? 300 : this.classList.contains("tb-tramo-cifra-txt") ? 20 : 0;
    });
    act(() => root.render(<TramosApilados grupoQa="prueba" tramos={[tramo("a", 0.6), tramo("b", 0.35), tramo("c", 0.05, true)]} />));
    expect(visibles()).toEqual(["si", "si", "no"]);
  });
});
