// @vitest-environment happy-dom
// G5 (QA del 19/11): el `transition` en línea que pone el ordenable pisaba el del borde de mazoResumen.css, y el borde
// del chip cambiaba en seco al activar un público.
import { act, createElement } from "react";
import { createRoot } from "react-dom/client";
import { describe, expect, it } from "vitest";
import { ChipsPublicos } from "./ChipsPublicos";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe("chips de públicos del mazo", () => {
  it("el estilo en línea de cada chip conserva la transición del borde", () => {
    const host = document.createElement("div");
    document.body.appendChild(host);
    const root = createRoot(host);
    act(() => root.render(createElement(ChipsPublicos, {
      bases: ["estudiantes", "egresados"], publicos: ["estudiantes"], onPublico: () => undefined, onMoverPublico: () => undefined,
    })));
    const chips = Array.from(host.querySelectorAll<HTMLElement>(".pulso-f6-mazo-publico"));
    expect(chips).toHaveLength(2);
    for (const chip of chips) expect(chip.style.transition).toContain("border-color");
    act(() => root.unmount());
    host.remove();
  });
});
