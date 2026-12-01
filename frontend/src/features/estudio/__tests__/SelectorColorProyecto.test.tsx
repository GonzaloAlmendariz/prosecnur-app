// @vitest-environment happy-dom
// Selector de color del proyecto en la Ficha del estudio: doce muestras, el elegido marcado, clic y flechas.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { SelectorColorProyecto } from "../SelectorColorProyecto";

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
});

function pintar(valor: string, onCambiar = vi.fn()) {
  act(() => root.render(<SelectorColorProyecto valor={valor} onCambiar={onCambiar} />));
  return onCambiar;
}

const radios = () => [...host.querySelectorAll<HTMLButtonElement>('[role="radio"]')];

describe("selector de color del proyecto", () => {
  test("ofrece doce colores y marca el elegido; el isotipo dice su nombre", () => {
    pintar("petroleo");
    expect(radios()).toHaveLength(12);
    const elegidos = radios().filter((r) => r.getAttribute("aria-checked") === "true");
    expect(elegidos.map((r) => r.getAttribute("aria-label"))).toEqual(["Petróleo"]);
    expect(host.querySelector(".estudio-color__opcion.is-elegido")?.parentElement?.textContent).toBe("Petróleo");
  });

  test("sin color declarado queda elegido el de la marca", () => {
    pintar("");
    expect(radios().find((r) => r.getAttribute("aria-checked") === "true")?.getAttribute("aria-label")).toBe("Marino");
  });

  test("un clic elige el color y las flechas se mueven en círculo", () => {
    const onCambiar = pintar("marino");
    act(() => radios()[4].click());
    expect(onCambiar).toHaveBeenLastCalledWith("burdeos");
    act(() => {
      radios()[0].dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowLeft", bubbles: true }));
    });
    expect(onCambiar).toHaveBeenLastCalledWith("grafito");
  });
});
