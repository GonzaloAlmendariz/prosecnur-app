// @vitest-environment happy-dom
// Alta, cambio de tipo y conversión de un `rank` importado. Mata: que "Ordenar opciones" vuelva a escribir un `rank`
// (o que reaparezca "Arrastrar") en el menú de alta o en "Cambiar el tipo", un `rank` filtrado a lo marcado sin aviso,
// la conversión que deja las dos filas o no toma el máximo de la restricción, y el interruptor que no escribe el trato.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { ProveedorReglas } from "../kit";
import { alcanceDeLectura } from "../kit/alcanceLectura";
import { TIPOS_INSERTABLES } from "../outline/tiposInsertables";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { cloneWorkbook, getCell, rowToRecord } from "../parsing/sheetUtils";
import { insertarEn } from "../state/accionesConstructor";
import { FichaConstructor, type AccionesFicha } from "../canvas/ficha/FichaConstructor";
import type { XlsformEditorWorkbook } from "../types";
import { maximoDeRestriccion } from "./conversionRank";
import { workbookDelCaso } from "./casoCompartido.fixture";

const conRank = (): XlsformEditorWorkbook => ({
  survey: {
    name: "survey",
    columns: ["type", "name", "label", "constraint", "choice_filter"],
    rows: [
      ["select_multiple vias", "acude", "¿A dónde acudes?", "count-selected(.) <= 2", ""],
      ["rank vias", "acude_orden", "Ordena las que marcaste", "", "selected(${acude}, name)"],
      ["rank vias", "orden_libre", "Ordena todas", "", ""],
      ["select_one vias", "una", "Una vía", "", ""],
      ["text", "nota", "Sobre ${acude_orden}", "", ""],
    ],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [["vias", "1", "Medios oficiales"], ["vias", "2", "Mi facultad"], ["vias", "3", "Un docente"]] },
  settings: { name: "settings", columns: [], rows: [] },
});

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

const nada = () => undefined;
function montar(wb: XlsformEditorWorkbook, name: string, extra: Partial<AccionesFicha> = {}) {
  const idx = buildXlsformIndex(wb);
  const node = idx.structure.outline.find((n) => n.name === name)!;
  const choices = idx.catalogs.find((c) => c.listName === node.typeInfo.listName)?.items ?? [];
  const acciones: AccionesFicha = {
    campo: nada, tipo: nada, obligatoria: nada, asignarLista: nada, crearLista: nada, duplicar: nada, moverASeccion: nada,
    eliminar: nada, alternarRepeticion: nada, seleccionarFila: nada, irPestana: nada, ajuste: nada, editarFormulario: nada, ...extra,
  };
  act(() => root.render(
    <ProveedorReglas structure={idx.structure} scope={alcanceDeLectura(idx.structure, idx.catalogs)} survey={wb.survey}>
      <FichaConstructor workbook={wb} structure={idx.structure} selection={{ kind: "survey", rowIndex: node.rowIndex }} node={node}
        settingsRecord={null} choices={choices} catalogs={idx.catalogs} usosPorLista={new Map([["vias", 4]])} diagnostics={[]} acciones={acciones} />
    </ProveedorReglas>,
  ));
}
const boton = (texto: string) => [...document.querySelectorAll("button")].find((b) => b.textContent?.trim() === texto);
const pulsar = (el: Element | null | undefined) => { expect(el).toBeTruthy(); act(() => { (el as HTMLElement).click(); }); };
/** Aplica sobre una copia lo que la ficha pidió escribir. */
function escrito(wb: XlsformEditorWorkbook, editar: ReturnType<typeof vi.fn>): XlsformEditorWorkbook {
  expect(editar).toHaveBeenCalledTimes(1);
  const draft = cloneWorkbook(wb);
  (editar.mock.calls[0]![0] as (d: XlsformEditorWorkbook) => void)(draft);
  return draft;
}

describe("alta y cambio de tipo", () => {
  test('el menú de alta ofrece "Ordenar opciones" en el grupo de opciones y nunca "Arrastrar"', () => {
    expect(TIPOS_INSERTABLES.find((t) => t.label === "Ordenar opciones")).toMatchObject({ group: "choices" });
    expect(TIPOS_INSERTABLES.some((t) => /arrastr/i.test(`${t.label} ${t.hint}`))).toBe(false);
  });

  test('"+" con "Ordenar opciones" crea una selección múltiple con tabla de lugares, no un rank', () => {
    const wb = conRank();
    const idx = buildXlsformIndex(wb);
    const r = insertarEn(wb, idx.structure, { despuesDeFila: 3, seccionFila: null }, "rank");
    expect(rowToRecord(wb.survey, r.rowIndex)).toMatchObject({ type: `select_multiple ${r.listName}`, pulso_orden: "tabla", label: "Nueva pregunta de orden" });
    expect(r.listName).not.toBe("");
  });

  test('"Cambiar el tipo" a "Ordenar opciones" conserva la lista y escribe la tabla; el menú no ofrece "Arrastrar"', () => {
    const wb = conRank();
    const editarFormulario = vi.fn();
    const tipo = vi.fn();
    montar(wb, "una", { editarFormulario, tipo });
    pulsar(document.querySelector("button.xfh-cab__tipo"));
    const items = [...document.querySelectorAll("[role='menuitemradio']")].map((b) => b.textContent?.trim());
    expect(items).toContain("Ordenar opciones");
    expect(items.some((t) => /arrastr/i.test(t ?? ""))).toBe(false);
    pulsar([...document.querySelectorAll("[role='menuitemradio']")].find((b) => b.textContent?.trim() === "Ordenar opciones"));
    expect(tipo).not.toHaveBeenCalled();
    const d = escrito(wb, editarFormulario);
    expect(rowToRecord(d.survey, 3)).toMatchObject({ type: "select_multiple vias", name: "una", pulso_orden: "tabla" });
  });

  test("salir de Ordenar opciones hacia otra selección borra las columnas del orden", () => {
    const wb = workbookDelCaso();
    const editarFormulario = vi.fn();
    montar(wb, "p9", { editarFormulario });
    pulsar(document.querySelector("button.xfh-cab__tipo"));
    pulsar([...document.querySelectorAll("[role='menuitemradio']")].find((b) => b.textContent?.trim() === "Selección múltiple"));
    const d = escrito(wb, editarFormulario);
    const p9 = d.survey.rows.findIndex((r) => r[1] === "p9");
    expect(getCell(d.survey, p9, "type")).toBe("select_multiple rasgos");
    expect(getCell(d.survey, p9, "pulso_orden")).toBe("");
  });

  test('el interruptor "Tratar de usted" escribe el trato', () => {
    const campo = vi.fn();
    montar(workbookDelCaso(), "p2", { campo });
    pulsar(document.querySelector("[role='switch'][aria-labelledby]") ?? [...document.querySelectorAll("[role='switch']")].at(-1));
    expect(campo).toHaveBeenCalledWith("pulso_orden_trato", "usted");
  });
});

describe('"Usar tabla de lugares" en un rank importado', () => {
  test("el máximo sale de la restricción de la selección", () => {
    expect(maximoDeRestriccion("count-selected(.) <= 3")).toBe(3);
    expect(maximoDeRestriccion("count-selected(.) < 4 and not(selected(., '9'))")).toBe(3);
    expect(maximoDeRestriccion("count-selected(.) <= 12")).toBeNull();
    expect(maximoDeRestriccion("")).toBeNull();
  });

  test("filtrado a lo marcado: avisa, quita el rank y marca la selección de origen con su máximo", () => {
    const wb = conRank();
    const editarFormulario = vi.fn();
    const seleccionarFila = vi.fn();
    montar(wb, "acude_orden", { editarFormulario, seleccionarFila });
    const aviso = document.querySelector(".xfot-arrastre")!;
    expect(aviso.textContent).toContain("En Kobo web esta pregunta de orden no deja arrastrar.");
    expect(aviso.textContent).toContain("acude_1ra y acude_2da");
    expect(aviso.textContent).toContain("la columna acude_orden deja de existir");
    expect(aviso.textContent).toContain("Hay 1 celda que la cita y queda sin destino.");
    pulsar(boton("Usar tabla de lugares"));
    const d = escrito(wb, editarFormulario);
    expect(d.survey.rows.map((r) => r[1])).toEqual(["acude", "orden_libre", "una", "nota"]);
    expect(rowToRecord(d.survey, 0)).toMatchObject({ type: "select_multiple vias", pulso_orden: "tabla", pulso_orden_max: "2", constraint: "count-selected(.) <= 2" });
    expect(seleccionarFila).toHaveBeenCalledWith(0);
  });

  test("sin filtro: la propia fila pasa a tabla de lugares sin tope", () => {
    const wb = conRank();
    const editarFormulario = vi.fn();
    montar(wb, "orden_libre", { editarFormulario });
    expect(document.querySelector(".xfot-arrastre")?.textContent).toContain("orden_libre_1ra, orden_libre_2da y orden_libre_3ra");
    pulsar(boton("Usar tabla de lugares"));
    const d = escrito(wb, editarFormulario);
    expect(d.survey.rows).toHaveLength(5);
    expect(rowToRecord(d.survey, 2)).toMatchObject({ type: "select_multiple vias", name: "orden_libre", label: "Ordena todas", pulso_orden: "tabla" });
    expect(getCell(d.survey, 2, "pulso_orden_max")).toBe("");
  });

  test("una pregunta que no es un rank no muestra el aviso", () => {
    montar(conRank(), "acude");
    expect(document.querySelector(".xfot-arrastre")).toBeNull();
  });
});
