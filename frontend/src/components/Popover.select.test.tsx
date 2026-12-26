// @vitest-environment happy-dom
/**
 * Un PulsoSelect dentro de un Popover: su lista cuelga de `document.body`, fuera del panel. Elegir con el ratón cerraba
 * el Popover (Recorridos, "Agregar escena": cambiar de página perdía el cuadro); con el teclado no.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { Popover } from "./Popover";
import { PulsoSelect } from "./PulsoSelect";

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

const pulsar = (el: Element) => act(() => void el.dispatchEvent(new Event("pointerdown", { bubbles: true })));

it("pulsar en la lista abierta de un PulsoSelect del panel no cierra el Popover; pulsar fuera sí", () => {
  const alCambiar = vi.fn();
  act(() =>
    root.render(
      <Popover open onOpenChange={alCambiar} trigger={<button type="button">Abrir</button>}>
        <PulsoSelect value="a" onValueChange={vi.fn()} ariaLabel="Página" options={[{ value: "a", label: "Resumen" }, { value: "b", label: "Gestión" }]} />
      </Popover>,
    ),
  );
  const combo = document.querySelector('[role="combobox"]') as HTMLElement;
  act(() => void combo.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true })));
  const opcion = [...document.querySelectorAll('[role="option"]')].find((o) => o.textContent?.includes("Gestión")) as HTMLElement;
  expect(opcion, "la lista se abrió").toBeTruthy();
  pulsar(opcion);
  expect(alCambiar).not.toHaveBeenCalled();
  act(() => {
    opcion.focus();
    opcion.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true }));
  });
  pulsar(document.body);
  expect(alCambiar).toHaveBeenCalledWith(false);
});
