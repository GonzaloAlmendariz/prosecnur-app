// @vitest-environment happy-dom
// Un filtro de "Marcadas en otra pregunta" no tiene columna propia en la lista: su matriz de opción por respuesta
// escribía en `name`, y un clic borraba o duplicaba el código de la opción. Mata: esa matriz editable, y la lista
// de opciones fijas que deja de escribir `or name = '…'`.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { ChoiceFiltersView } from "./ChoiceFiltersView";
import { fijarNumeroOpcion, marcarCascada, reemplazarCodigos } from "./escrituraFiltros";
import { analizarFiltro } from "./modeloFiltros";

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
    rows: [["vias", "1", "Medios oficiales"], ["vias", "2", "Mi facultad"], ["vias", "3", "Un docente"]],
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

const montar = (onWorkbookChange: (w: XlsformEditorWorkbook) => void) => act(() => root.render(
  <MemoryRouter initialEntries={["/editor-xlsform"]}>
    <ChoiceFiltersView open structure={parseBuilderStructure(wb.survey)} choicesColumns={wb.choices.columns} choicesRows={wb.choices.rows}
      seleccionada="acude_orden" onSeleccionar={() => {}} workbook={wb} onWorkbookChange={onWorkbookChange} />
  </MemoryRouter>,
));

test("ningún control del detalle cambia los códigos de la lista", () => {
  const cambios: XlsformEditorWorkbook[] = [];
  montar((w) => cambios.push(w));
  const detalle = host.querySelector("[role='region'][aria-label='Filtro de acude_orden']")!;
  expect(detalle).toBeTruthy();
  const controles = detalle.querySelectorAll<HTMLElement>(".xfz-zona button, .xfz-zona [role='switch']");
  // Que haya controles que pulsar: sin ellos la prueba pasaría por ausencia.
  expect(controles.length).toBeGreaterThan(3);
  for (const control of controles) {
    act(() => { control.click(); });
  }
  const iN = wb.choices.columns.indexOf("name");
  for (const w of cambios) expect(w.choices.rows.map((r) => r[iN])).toEqual(["1", "2", "3"]);
  // No hay matriz de opción por respuesta: cada opción depende sólo de sí misma.
  expect(detalle.querySelector("table.xcf-mx")).toBeNull();
});

test('"Se muestra siempre" suma la opción al filtro sin tocar la lista', () => {
  const onWorkbookChange = vi.fn();
  montar(onWorkbookChange);
  const interruptor = host.querySelector<HTMLElement>(".xfz-op[data-opcion='2'] [role='switch'][aria-label$='se muestra siempre']");
  expect(interruptor).toBeTruthy();
  act(() => { interruptor!.click(); });
  expect(onWorkbookChange).toHaveBeenCalledTimes(1);
  const escrito = onWorkbookChange.mock.calls[0]![0] as XlsformEditorWorkbook;
  expect(escrito.survey.rows[1]![3]).toBe("selected(${acude}, name) or name = '2'");
  expect(escrito.choices).toBe(wb.choices);
});

test("marcar una celda de cascada nunca escribe en el código, la lista o el rótulo de la opción", () => {
  for (const columna of ["name", "list_name", "label", "label::es"]) {
    expect(marcarCascada(wb, "vias", columna, "marcada", "1", "2"), columna).toBe(wb);
  }
  // En una columna propia sí escribe.
  const iR = marcarCascada(wb, "vias", "region", "igual", "1", "norte");
  expect(iR.choices.columns).toContain("region");
  expect(iR.choices.rows[0]![iR.choices.columns.indexOf("region")]).toBe("norte");
});

test("ningún escritor de celdas toca el código de la opción, tampoco el arreglo de un aviso", () => {
  expect(reemplazarCodigos(wb, "vias", "name", [{ de: "1", a: "9" }])).toBe(wb);
  expect(fijarNumeroOpcion(wb, "vias", "name", "1", "9")).toBe(wb);
});

test("un filtro de marcadas con otra lista avisa, pero no ofrece corregir códigos", () => {
  // La pregunta anterior usa otra lista: las opciones de `vias` no coinciden con sus respuestas.
  const otra: XlsformEditorWorkbook = {
    ...wb,
    survey: { ...wb.survey, rows: [["select_multiple letras", "acude", "¿A dónde acudes?", ""], wb.survey.rows[1]!] },
    choices: { ...wb.choices, rows: [...wb.choices.rows, ["letras", "1a", "Uno"], ["letras", "2a", "Dos"], ["letras", "3a", "Tres"]] },
  };
  const a = analizarFiltro({ structure: parseBuilderStructure(otra.survey), choices: otra.choices }, 1)!;
  const nunca = a.diagnosticos.filter((d) => d.clase === "nunca");
  expect(nunca.length).toBe(1);
  for (const d of nunca) expect(d.clase === "nunca" ? d.arreglo : null).toBeNull();
});
