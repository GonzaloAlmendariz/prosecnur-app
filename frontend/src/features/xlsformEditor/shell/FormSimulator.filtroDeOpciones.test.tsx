// @vitest-environment happy-dom
// "Probar" aplica el filtro de opciones. Mata: la pregunta de orden que muestra toda la lista, el vacío sin texto
// propio antes de responder la pregunta anterior, y el puesto que sigue contado cuando su opción se desmarca arriba.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { FormSimulator } from "./FormSimulator";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "choice_filter"],
    rows: [
      ["select_multiple vias", "acude", "¿A dónde acudes?", ""],
      ["rank vias", "acude_orden", "Ordena las que marcaste", "selected(${acude}, name)"],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label"],
    rows: [
      ["vias", "1", "Medios oficiales"], ["vias", "2", "Mi facultad"], ["vias", "3", "Un docente"],
      ["vias", "4", "Mis colegas"], ["vias", "5", "La prensa"],
    ],
  },
  settings: { columns: [], rows: [] },
};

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

const grupo = (nombre: string) => host.querySelector<HTMLElement>(`[aria-label="${nombre}"]`);
const textos = (g: Element | null) => [...(g?.querySelectorAll(".pulso-xfsim-option-label") ?? [])].map((x) => x.textContent);
const pulsar = (g: Element | null, texto: string) => {
  const b = [...(g?.querySelectorAll("button") ?? [])].find((x) => x.textContent?.includes(texto));
  expect(b, texto).toBeTruthy();
  act(() => { b!.click(); });
};
const puestos = () => [...(grupo("Ordena las que marcaste")?.querySelectorAll("button") ?? [])]
  .map((b) => `${b.querySelector(".pulso-xfsim-rank-pos")?.textContent ?? "-"} ${b.querySelector(".pulso-xfsim-option-label")?.textContent}`);

test("la pregunta de orden muestra sólo lo marcado antes y suelta el puesto de lo que se desmarca", () => {
  act(() => root.render(<FormSimulator workbook={wb} structure={parseBuilderStructure(wb.survey)} />));

  // Antes de responder la pregunta anterior no hay opciones, y lo dice con su causa.
  expect(grupo("Ordena las que marcaste")).toBeNull();
  expect(host.textContent).toContain("Sus opciones dependen de respuestas anteriores; con las actuales no queda ninguna.");

  for (const t of ["Medios oficiales", "Un docente", "Mis colegas"]) pulsar(grupo("¿A dónde acudes?"), t);
  expect(textos(grupo("Ordena las que marcaste"))).toEqual(["Medios oficiales", "Un docente", "Mis colegas"]);
  expect(host.textContent).not.toContain("no queda ninguna");

  pulsar(grupo("Ordena las que marcaste"), "Un docente");
  pulsar(grupo("Ordena las que marcaste"), "Medios oficiales");
  expect(puestos()).toEqual(["2 Medios oficiales", "1 Un docente", "- Mis colegas"]);

  // Se desmarca arriba la que iba primera: sale de la lista y la que iba segunda pasa a primera.
  pulsar(grupo("¿A dónde acudes?"), "Un docente");
  expect(puestos()).toEqual(["1 Medios oficiales", "- Mis colegas"]);

  // Al volver a marcarla reaparece sin puesto: no recuerda el orden anterior.
  pulsar(grupo("¿A dónde acudes?"), "Un docente");
  expect(puestos()).toEqual(["1 Medios oficiales", "- Un docente", "- Mis colegas"]);
});
