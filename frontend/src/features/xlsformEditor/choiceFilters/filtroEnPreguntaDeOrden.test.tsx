// @vitest-environment happy-dom
// Una pregunta de orden recibe un filtro desde "Nuevo filtro". Mata: el asistente que sólo ofrece preguntas de
// selección como destino, una pregunta de orden ofrecida como "pregunta donde se marcaron", y la vista previa que
// pinta sus opciones con el glifo de respuesta única.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { ChoiceFiltersView } from "./ChoiceFiltersView";
import { esDestinoDeFiltro, esPreguntaDeSeleccion } from "./modeloFiltros";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "choice_filter"],
    rows: [
      ["rank vias", "orden_previo", "Ordena todas las vías", ""],
      ["select_multiple vias", "acude", "¿A dónde acudes?", ""],
      ["rank vias", "acude_orden", "Ordena las que marcaste", ""],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label"],
    rows: [["vias", "1", "Medios oficiales"], ["vias", "2", "Mi facultad"], ["vias", "3", "Un docente"]],
  },
  settings: { columns: [], rows: [] },
};
const conFiltro: XlsformEditorWorkbook = {
  ...wb,
  survey: { ...wb.survey, rows: wb.survey.rows.map((r) => (r[1] === "acude_orden" ? [r[0]!, r[1]!, r[2]!, "selected(${acude}, name)"] : r)) },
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

const pulsar = (el: Element | null | undefined) => {
  expect(el).toBeTruthy();
  act(() => { (el as HTMLElement).click(); });
};
const boton = (texto: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim().includes(texto));
const opciones = () => [...document.querySelectorAll("[role='dialog'] [role='option']")];
const codigos = () => opciones().map((o) => o.querySelector("code")?.textContent);
const opcion = (codigo: string) => opciones().find((o) => o.querySelector("code")?.textContent === codigo);

test("el modelo: una pregunta de orden recibe filtro, pero no es respuesta previa de otro", () => {
  const orden = parseBuilderStructure(wb.survey).outline.find((n) => n.name === "acude_orden")!;
  expect(esDestinoDeFiltro(orden)).toBe(true);
  expect(esPreguntaDeSeleccion(orden)).toBe(false);
});

test('"Nuevo filtro" sobre una pregunta de orden escribe lo marcado en la pregunta anterior', () => {
  const onWorkbookChange = vi.fn();
  act(() => root.render(
    <MemoryRouter initialEntries={["/editor-xlsform"]}>
      <ChoiceFiltersView open structure={parseBuilderStructure(wb.survey)} choicesColumns={wb.choices.columns} choicesRows={wb.choices.rows}
        seleccionada={null} onSeleccionar={() => {}} workbook={wb} onWorkbookChange={onWorkbookChange} />
    </MemoryRouter>,
  ));
  pulsar(boton("Nuevo filtro"));
  expect(codigos()).toEqual(["orden_previo", "acude", "acude_orden"]);
  pulsar(opcion("acude_orden"));
  pulsar(boton("Continuar"));
  pulsar([...document.querySelectorAll("[role='dialog'] [role='radio']")].find((r) => r.textContent?.includes("Marcadas en otra pregunta")));
  pulsar(boton("Continuar"));
  // Las candidatas son las de selección anteriores: la pregunta de orden de más arriba no se ofrece.
  expect(codigos()).toEqual(["acude"]);
  pulsar(opcion("acude"));
  pulsar(boton("Crear filtro"));
  expect(onWorkbookChange).toHaveBeenCalledTimes(1);
  const escrito = onWorkbookChange.mock.calls[0]![0] as XlsformEditorWorkbook;
  const iF = escrito.survey.columns.indexOf("choice_filter");
  expect(escrito.survey.rows.map((r) => r[iF] ?? "")).toEqual(["", "", "selected(${acude}, name)"]);
});

test("la vista previa de una pregunta de orden lista sus opciones con el glifo de orden", () => {
  const html = renderToStaticMarkup(
    <MemoryRouter>
      <ChoiceFiltersView open structure={parseBuilderStructure(conFiltro.survey)} choicesColumns={conFiltro.choices.columns} choicesRows={conFiltro.choices.rows}
        seleccionada="acude_orden" onSeleccionar={() => {}} workbook={conFiltro} onWorkbookChange={() => {}} />
    </MemoryRouter>,
  );
  expect(html).toContain("Qué ve el encuestado");
  expect(html).toContain("xcf-vista__glifo is-orden");
  expect(html).not.toMatch(/class="xcf-vista__glifo"/);
});
