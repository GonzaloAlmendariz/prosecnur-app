// @vitest-environment happy-dom
// La escala en la ficha muestra sus valores y sus campos siguen al archivo. Mata: campos que se quedaban con el valor
// viejo al deshacer, porque no se volvían a leer de `parameters`.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import { EscalaFicha } from "./EscalaFicha";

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
const valores = () => [...host.querySelectorAll("input")].map((i) => i.value);

test("muestra los valores de la escala y toma los del archivo cuando cambian por fuera", () => {
  act(() => root.render(<EscalaFicha parameters="start=1 end=10 step=1" onCambio={() => {}} />));
  expect(valores()).toEqual(["1", "10", "1"]);
  expect(host.querySelectorAll(".xfh-escala__muestra li")).toHaveLength(10);
  act(() => root.render(<EscalaFicha parameters="start=0 end=10 step=1" onCambio={() => {}} />));
  expect(valores()).toEqual(["0", "10", "1"]);
  expect(host.querySelector(".xfh-escala__muestra li")?.textContent).toBe("0");
});
