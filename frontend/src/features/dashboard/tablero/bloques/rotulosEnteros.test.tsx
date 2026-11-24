// @vitest-environment happy-dom
/** Un rótulo recortado por palabra vuelve a su texto entero para medirlo en foco, y solo si sigue siendo el que se recortó. */
import { act, useRef } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { rotulosEnteros, useCortePorPalabra } from "./cortePorPalabra";

const ENTERO = "Trabaja en empleo informal o en una actividad informal generadora de ingresos";
let alto: PropertyDescriptor | undefined;
let host: HTMLDivElement;
let raiz: ReturnType<typeof createRoot>;

function Bloque() {
  const ref = useRef<HTMLDivElement | null>(null);
  useCortePorPalabra(ref);
  return (
    <div ref={ref}>
      <span className="tb-barra-rot">{ENTERO}</span>
    </div>
  );
}

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  alto = Object.getOwnPropertyDescriptor(Element.prototype, "scrollHeight");
  // Caben 60 letras; con más, el rótulo desborda sus líneas.
  Object.defineProperty(HTMLElement.prototype, "scrollHeight", { configurable: true, get(this: HTMLElement) { return (this.textContent ?? "").length > 60 ? 40 : 0; } });
  host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
  act(() => raiz.render(<Bloque />));
});

afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
  Reflect.deleteProperty(HTMLElement.prototype, "scrollHeight");
  if (alto) Object.defineProperty(Element.prototype, "scrollHeight", alto);
});

const rotulo = () => host.querySelector(".tb-barra-rot") as HTMLElement;

it("el recorte pone puntos y `rotulosEnteros` devuelve el texto completo", () => {
  expect(rotulo().textContent).toMatch(/…$/);
  rotulosEnteros(host);
  expect(rotulo().textContent).toBe(ENTERO);
});

it("un texto nuevo escrito después no se pisa con el anterior", () => {
  (rotulo().firstChild as Text).nodeValue = "No sabe";
  rotulosEnteros(host);
  expect(rotulo().textContent).toBe("No sabe");
});
