// @vitest-environment happy-dom
// "Abrir en Probar" (Filtros de opciones) llega con la pregunta en el `foco`. Mata: la prueba que arranca siempre en
// la primera página, y un salto a ninguna parte cuando la pregunta no existe.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { FormSimulator } from "./FormSimulator";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "relevant"],
    rows: [
      ["begin_group", "s1", "Datos", ""],
      ["text", "nombre", "Nombre", ""],
      ["end_group", "", "", ""],
      ["begin_group", "s2", "Medios", ""],
      ["text", "medio", "Medio que usa", ""],
      ["end_group", "", "", ""],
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
const titulo = () => host.querySelector(".pulso-xfsim-page-title")?.textContent;

test("abre la página de la pregunta pedida", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={structure} pregunta="medio" />));
  expect(titulo()).toBe("Medios");
});

test("sin pregunta, o con una que no existe, arranca en la primera página", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={structure} />));
  expect(titulo()).toBe("Datos");
  act(() => root.unmount());
  root = createRoot(host);
  act(() => root.render(<FormSimulator workbook={wb} structure={structure} pregunta="no_existe" />));
  expect(titulo()).toBe("Datos");
});
