// @vitest-environment happy-dom
// Columnas que antes solo se editaban en Hojas. Mata: el interruptor que no escribe `read_only`, la condición escrita
// que se pierde al mostrarse como interruptor y el disparador que no se escribe como `${nombre}`.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseType } from "../../parsing/parseType";
import type { BuilderNode } from "../../types";
import { nombreDeDisparador, OtrasColumnasFicha, soloLecturaEsFija } from "./OtrasColumnasFicha";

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

const nodo = (extra: Partial<BuilderNode>) =>
  ({ rowIndex: 5, name: "total", kind: "question", typeInfo: parseType("integer"), appearance: "", ...extra }) as BuilderNode;

describe("otras columnas en la ficha (D6)", () => {
  it("lee read_only y trigger", () => {
    expect(soloLecturaEsFija("yes")).toBe(true);
    expect(soloLecturaEsFija("")).toBe(true);
    expect(soloLecturaEsFija("${a} = '1'")).toBe(false);
    expect(nombreDeDisparador("${edad}")).toBe("edad");
    expect(nombreDeDisparador("edad")).toBe("");
  });

  it("el interruptor escribe yes y el disparador ${nombre}", () => {
    const onCampo = vi.fn();
    act(() => root.render(
      <OtrasColumnasFicha node={nodo({ calculation: "${a} + 1" })} variables={[{ name: "a", label: "Edad", baseType: "integer" }]} onCampo={onCampo} />,
    ));
    act(() => (host.querySelector("[role=switch]") as HTMLElement).click());
    expect(onCampo).toHaveBeenCalledWith("read_only", "yes");
    const select = host.querySelector("select") as HTMLSelectElement;
    act(() => {
      select.value = "a";
      select.dispatchEvent(new Event("change", { bubbles: true }));
    });
    expect(onCampo).toHaveBeenCalledWith("trigger", "${a}");
  });

  it("un read_only con condición se muestra como texto, sin interruptor", () => {
    act(() => root.render(<OtrasColumnasFicha node={nodo({ read_only: "${a} = '1'" })} variables={[]} onCampo={() => {}} />));
    expect(host.querySelector("[role=switch]")).toBeNull();
    expect((host.querySelector("input") as HTMLInputElement | null)).not.toBeNull();
    expect(host.textContent).toContain("Solo lectura cuando");
    expect(host.querySelector("select")).toBeNull();
  });
});
