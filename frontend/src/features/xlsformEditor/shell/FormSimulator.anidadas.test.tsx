// @vitest-environment happy-dom
// Repeticiones anidadas en Probar (C8). Mata: las vueltas de adentro compartidas entre las vueltas de afuera (lo que se
// responde en el miembro 1 del hogar 1 aparecía en el hogar 2) y el "Siguiente" que no vuelve al hogar que sigue.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { FormSimulator } from "./FormSimulator";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "repeat_count"],
    rows: [
      ["begin_repeat", "hogar", "Hogar", "2"],
      ["text", "jefe", "Jefe del hogar", ""],
      ["begin_repeat", "miembro", "Miembro", "2"],
      ["text", "nombre", "Nombre del miembro", ""],
      ["end_repeat", "miembro", "", ""],
      ["end_repeat", "hogar", "", ""],
      ["begin_group", "cierre", "Cierre", ""],
      ["text", "obs", "Observaciones", ""],
      ["end_group", "cierre", "", ""],
    ],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: [], rows: [] },
};
const structure = parseBuilderStructure(wb.survey);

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
  document.body.innerHTML = "";
});

const titulo = () => host.querySelector(".pulso-xfsim-page-title strong")?.textContent ?? "";
const vuelta = () => host.querySelector(".pulso-xfsim-instancia")?.textContent ?? "";
const siguiente = () => act(() => [...host.querySelectorAll("button")].find((b) => b.textContent?.includes("Siguiente"))!.click());
const escribir = (etiqueta: string, valor: string) => {
  const input = host.querySelector<HTMLInputElement>(`input[aria-label="${etiqueta}"]`)!;
  act(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    set.call(input, valor);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
};
const valor = (etiqueta: string) => host.querySelector<HTMLInputElement>(`input[aria-label="${etiqueta}"]`)?.value;

test("cada hogar tiene sus propios miembros y Siguiente recorre miembro por miembro y hogar por hogar", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={structure} />));
  const recorrido: string[] = [];
  for (let i = 0; i < 7; i += 1) {
    recorrido.push(`${titulo()} ${vuelta()}`.trim());
    if (titulo() === "Miembro") {
      if (valor("Nombre del miembro") !== "") recorrido.push(`ya respondida: ${valor("Nombre del miembro")}`);
      escribir("Nombre del miembro", `m${recorrido.length}`);
      expect(valor("Nombre del miembro")).toBe(`m${recorrido.length}`);
    }
    if (titulo() === "Cierre") break;
    siguiente();
  }
  expect(recorrido).toEqual([
    "Hogar 1 de 2",
    "Miembro 1 de 2, en la vuelta 1",
    "Miembro 2 de 2, en la vuelta 1",
    "Hogar 2 de 2",
    "Miembro 1 de 2, en la vuelta 2",
    "Miembro 2 de 2, en la vuelta 2",
    "Cierre",
  ]);
});
