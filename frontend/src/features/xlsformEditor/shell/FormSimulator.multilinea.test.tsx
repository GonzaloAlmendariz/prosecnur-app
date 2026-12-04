// @vitest-environment happy-dom
// "Varias líneas" (multiline) se responde en Probar en un área de varias líneas. Mata: el campo de una sola línea que
// se veía aunque la pregunta tuviera esa apariencia (capacitación 2026-12-04).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { FormSimulator } from "./FormSimulator";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "appearance"],
    rows: [
      ["begin_group", "s1", "Cierre", ""],
      ["text", "referencia", "Dirección o referencia", ""],
      ["text", "observaciones", "Observaciones del encuestador", "multiline"],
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

test("la pregunta con Varias líneas es un área de texto y la de una línea sigue siendo un campo", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={structure} />));
  const area = host.querySelector('textarea[aria-label="Observaciones del encuestador"]');
  expect(area).not.toBeNull();
  expect(host.querySelector('input[aria-label="Dirección o referencia"]')).not.toBeNull();
  expect(host.querySelectorAll("textarea")).toHaveLength(1);
});
