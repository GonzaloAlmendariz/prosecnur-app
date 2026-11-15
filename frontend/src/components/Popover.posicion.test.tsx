// @vitest-environment happy-dom
// A10 (visto en Frecuentes de Validación, V6): la lista se montaba en el flujo del marco del módulo en su primer
// cuadro, la mesa se acortaba, el botón subía y el Popover medía al botón en esa posición prestada. Al salir la lista
// del flujo el botón volvía a su sitio y la lista quedaba unos 130 px por encima. El Popover mide al disparador con la
// lista ya fuera del flujo.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import { Popover } from "./Popover";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  host.className = "pulso-page-frame";
  document.body.appendChild(host);
  root = createRoot(host);
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 1366 });
  Object.defineProperty(window, "innerHeight", { configurable: true, value: 768 });
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const BOTON_EN_SU_SITIO = 600;
const SUBIDA_DEL_MARCO = 130;

/** El botón está en su sitio salvo cuando la lista ocupa lugar en el flujo del marco: entonces sube 130 px. */
function rectDelBoton(): DOMRect {
  const lista = document.querySelector<HTMLElement>(".pulso-popover");
  const enFlujo = Boolean(lista) && lista!.style.position !== "fixed";
  const top = BOTON_EN_SU_SITIO - (enFlujo ? SUBIDA_DEL_MARCO : 0);
  return { top, bottom: top + 24, left: 400, right: 480, width: 80, height: 24, x: 400, y: top, toJSON: () => ({}) } as DOMRect;
}

describe("Popover: posición tras acortarse el marco (A10)", () => {
  test("la lista nace fuera del flujo y queda pegada a su botón", () => {
    act(() =>
      root.render(
        <Popover trigger={<button type="button">Frecuentes</button>} side="top" ariaLabel="Motivos frecuentes">
          <ul><li>Uno</li></ul>
        </Popover>,
      ),
    );
    const boton = host.querySelector("button")!;
    boton.getBoundingClientRect = rectDelBoton;
    act(() => boton.click());
    const lista = document.querySelector<HTMLElement>(".pulso-popover")!;
    expect(lista.style.position).toBe("fixed");
    // happy-dom no mide: la lista vale 0 de alto, así que con side="top" su borde inferior es top y debe quedar a GAP
    // (8 px) del borde superior del botón en su sitio, no 130 px más arriba.
    const top = Number.parseFloat(lista.style.top);
    expect(BOTON_EN_SU_SITIO - top).toBe(8);
  });
});
