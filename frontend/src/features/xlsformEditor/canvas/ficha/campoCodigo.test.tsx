// @vitest-environment happy-dom
// Código en la base: salir del campo aplica un código válido (con Tab quedaba sin aplicar y la lista nueva nacía con
// el código viejo); ir a "Descartar" no lo aplica y un código inválido tampoco.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { CampoCodigo } from "./CampoCodigo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function escribir(input: HTMLInputElement, texto: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
  act(() => {
    setter.call(input, texto);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
}

function montar(onCambio: (v: string) => void) {
  act(() => root.render(<CampoCodigo valor="pregunta_9" survey={null} onCambio={onCambio} />));
  return host.querySelector<HTMLInputElement>("input")!;
}

describe("CampoCodigo al salir del campo", () => {
  test("un código válido se aplica", () => {
    const onCambio = vi.fn();
    const input = montar(onCambio);
    act(() => input.focus());
    escribir(input, "artefactos");
    act(() => input.blur());
    expect(onCambio).toHaveBeenCalledWith("artefactos");
  });
  test("ir a Descartar no lo aplica", () => {
    const onCambio = vi.fn();
    const input = montar(onCambio);
    act(() => input.focus());
    escribir(input, "artefactos");
    const descartar = host.querySelector<HTMLButtonElement>('[aria-label="Descartar el cambio de código"]')!;
    act(() => { input.dispatchEvent(new FocusEvent("focusout", { bubbles: true, relatedTarget: descartar })); });
    expect(onCambio).not.toHaveBeenCalled();
  });
  test("un código inválido no se aplica", () => {
    const onCambio = vi.fn();
    const input = montar(onCambio);
    act(() => input.focus());
    escribir(input, "1 mal");
    act(() => input.blur());
    expect(onCambio).not.toHaveBeenCalled();
  });
});
