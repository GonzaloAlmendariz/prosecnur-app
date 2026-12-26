// @vitest-environment happy-dom
// El buscador de preguntas se usa sin mouse: la primera coincidencia queda señalada, las flechas la mueven y Enter la elige.
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import type { VarWithSource } from "../useVariables";

const v = (name: string, label: string, extra: Partial<VarWithSource> = {}): VarWithSource => ({ name, label, tipo: "select_one", seccion: "", source: "default", ...extra });
const variables = [v("codigo", "Código de la encuesta", { tipo: "text", graphable: false }), v("sexo", "Sexo"), v("s1", "Satisfecho con el servicio"), v("s2", "Satisfecho con el precio")];
vi.mock("../useVariables", async (orig) => ({
  ...(await orig<typeof import("../useVariables")>()),
  useVariables: () => ({ sources: [{ name: "default", variables }], multi: false, variables, relacionBases: null, baseActiva: "default", scope: "active", loading: false, error: "" }),
}));

let host: HTMLDivElement;
let root: Root;
const onChange = vi.fn();
const campo = () => document.querySelector<HTMLInputElement>('[aria-label="Buscar variable"]')!;
const senalada = () => document.querySelector("[data-senalada] code")?.textContent ?? null;
const cuenta = () => document.querySelector(".pulso-gv2-variable-popover-head small")?.textContent;
const tecla = (key: string) => act(() => void campo().dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })));
const escribir = (texto: string) => act(() => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(campo(), texto);
  campo().dispatchEvent(new Event("input", { bubbles: true }));
});

beforeEach(async () => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  onChange.mockReset();
  const { default: VariablePicker } = await import("../VariablePicker");
  host = document.body.appendChild(document.createElement("div"));
  root = createRoot(host);
  act(() => root.render(createElement(MemoryRouter, null, createElement(VariablePicker, { value: "sexo", onChange }))));
  act(() => host.querySelector<HTMLButtonElement>(".pulso-gv2-variable-trigger")?.click());
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe("VariablePicker con el teclado", () => {
  test("con texto, Enter elige la primera coincidencia y el encabezado cuenta las que quedan", () => {
    expect(cuenta()).toBe("4 disponibles");
    escribir("precio");
    expect(cuenta()).toBe("1 de 4 preguntas");
    expect(senalada()).toBe("s2");
    tecla("Enter");
    expect(onChange).toHaveBeenCalledWith("s2");
  });

  test("las flechas mueven la señal sin salir de la lista y otra búsqueda la devuelve al inicio", () => {
    escribir("satisfecho");
    tecla("ArrowDown");
    tecla("ArrowDown");
    expect(senalada()).toBe("s2");
    expect(campo().getAttribute("aria-activedescendant")).toBe(document.querySelector("[data-senalada]")?.id);
    escribir("satisfech");
    expect(senalada()).toBe("s1");
  });

  test("sin texto, Enter no cambia la pregunta y la primera flecha parte de la elegida", () => {
    tecla("Enter");
    expect(onChange).not.toHaveBeenCalled();
    tecla("ArrowDown");
    expect(senalada()).toBe("sexo");
  });

  test("lo que no se grafica va al final", () => {
    expect([...document.querySelectorAll('[role="option"] code')].map((c) => c.textContent)).toEqual(["sexo", "s1", "s2", "codigo"]);
  });
});
