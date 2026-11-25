// @vitest-environment happy-dom
/**
 * Cifras que se pisan en una barra apilada (batería comparada, escala, cruce; prueba con un estudio real, 2026-11-24):
 * "12.5 %18.8 %" montadas en tramos angostos. Una cifra que no cabe en su tramo, con su margen, no se dibuja dentro;
 * su valor sigue en la tabla equivalente y al pasar o enfocar el tramo. Mide el ancho del tramo contra el del texto.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cifraCabeEnTramo, TramosApilados, type Tramo } from "./TramosApilados";

describe("cifraCabeEnTramo", () => {
  it("cabe con su margen a cada lado; sin medida, se deja como venía", () => {
    expect(cifraCabeEnTramo(60, 48)).toBe(true);
    expect(cifraCabeEnTramo(57, 52)).toBe(false);
    expect(cifraCabeEnTramo(0, 52)).toBe(true);
    expect(cifraCabeEnTramo(80, 0)).toBe(true);
  });
});

let host: HTMLDivElement;
let root: Root;
const ancho = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  // Pista de 440 px; cada cifra escrita mide 8 px por carácter ("12.5 %" mide 48 px).
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get(this: HTMLElement) {
      if (this.classList.contains("tb-tramos")) return 440;
      if (this.classList.contains("tb-tramo-cifra-txt")) return (this.textContent ?? "").length * 8;
      return 0;
    },
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
  if (ancho) Object.defineProperty(HTMLElement.prototype, "offsetWidth", ancho);
});

const tramo = (clave: string, proporcion: number): Tramo => ({ clave, proporcion, cifra: `${(proporcion * 100).toFixed(1)} %`, claro: false, estilo: {}, titulo: null });

it("en la batería, los tramos de 12.5 % y 11.8 % (55 y 52 px en una pista de 440) no escriben su cifra; los anchos sí", () => {
  act(() => root.render(<TramosApilados grupoQa="t" tramos={[tramo("a", 0.375), tramo("b", 0.125), tramo("c", 0.118), tramo("d", 0.382)]} />));
  const visibles = [...host.querySelectorAll<HTMLElement>(".tb-tramo-cifra")].map((c) => c.dataset.visible);
  expect(visibles).toEqual(["si", "no", "no", "si"]);
});
