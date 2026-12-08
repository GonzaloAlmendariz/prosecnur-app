// @vitest-environment happy-dom
// Escala Likert en fila (recorrido del 2026-12-08, pedido de Gonzalo: "muy usada en ACNUR"). Mata: la Vista previa de
// la ficha (Encuestado e Impreso) y la Vista del cuestionario la mostraban como lista vertical, la ficha del
// Cuestionario no decía su apariencia y decía "Aparece: Siempre" en una pregunta cuya sección tiene condición.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../../types";
import { buildCatalogs, parseBuilderStructure } from "../../parsing/buildIndex";
import { VistaPregunta } from "./VistaPregunta";
import { VistaCuestionario } from "../../shell/VistaCuestionario";
import { armarDocumento } from "../../cuestionario/modeloCuestionario";
import { fichaDePregunta } from "../../cuestionario/modeloFicha";

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label", "appearance", "relevant", "required"],
    rows: [
      ["select_one sn", "acepta", "¿Acepta participar?", "", "", "yes"],
      ["begin_group", "opinion", "Opinión", "", "${acepta} = '1'", ""],
      ["select_one sat", "sat", "¿Qué tan satisfecho está?", "likert", "", "yes"],
      ["end_group", "opinion", "", "", "", ""],
    ],
  },
  choices: {
    columns: ["list_name", "name", "label"],
    rows: [
      ["sn", "1", "Sí"], ["sn", "2", "No"],
      ["sat", "1", "Muy insatisfecho"], ["sat", "2", "Insatisfecho"], ["sat", "3", "Ni satisfecho ni insatisfecho"],
      ["sat", "4", "Satisfecho"], ["sat", "5", "Muy satisfecho"],
    ],
  },
  settings: { columns: [], rows: [] },
};
const structure = parseBuilderStructure(wb.survey);
const catalogos = buildCatalogs(wb.choices);
const sat = structure.outline.find((n) => n.name === "sat")!;
const opciones = catalogos.find((c) => c.listName === "sat")!.items;
const textos = (raiz: ParentNode) => [...raiz.querySelectorAll(".xf-likert__texto")].map((e) => e.textContent);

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

describe("Vista previa de la ficha", () => {
  test("Encuestado e Impreso la muestran en fila, con todos sus puntos enteros", () => {
    act(() => root.render(<VistaPregunta node={sat} choices={opciones} numero={2} />));
    expect(host.querySelector(".xf-likert")).not.toBeNull();
    expect(host.querySelector(".xfh-vista__ops")).toBeNull();
    expect(textos(host)).toEqual(["Muy insatisfecho", "Insatisfecho", "Ni satisfecho ni insatisfecho", "Satisfecho", "Muy satisfecho"]);
    act(() => [...host.querySelectorAll<HTMLButtonElement>("button")].find((b) => b.textContent === "Versión impresa")!.click());
    expect(host.querySelector(".xf-likert.is-imp")).not.toBeNull();
    expect([...host.querySelectorAll(".xf-likert__codigo")].map((e) => e.textContent)).toEqual(["1", "2", "3", "4", "5"]);
  });
});

describe("Vista del cuestionario", () => {
  test("la escala va en fila y la lista común sigue en columna", () => {
    const html = renderToStaticMarkup(
      <VistaCuestionario workbook={wb} structure={structure} logicaPendiente={false} abierta={null} onAbrir={() => {}} onEditar={() => {}} />,
    );
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(textos(doc)).toContain("Ni satisfecho ni insatisfecho");
    expect(doc.querySelector('[data-pregunta="acepta"] .pulso-xf-cue-opciones')).not.toBeNull();
    expect(doc.querySelector('[data-pregunta="sat"] .pulso-xf-cue-opciones')).toBeNull();
    expect(doc.body.textContent).toContain('La sección aparece si P1 es "Sí"');
  });

  test("la ficha dice su apariencia y la condición que hereda de su sección", () => {
    const doc = armarDocumento(structure, catalogos, []);
    const bloque = doc.flatMap((s) => s.bloques).find((b) => b.tipo === "pregunta" && b.pregunta.nodo.name === "sat");
    const ficha = fichaDePregunta(bloque!.tipo === "pregunta" ? bloque!.pregunta : (null as never));
    expect(ficha.apariencia).toBe("Escala Likert");
    expect(ficha.condicion).toBeNull();
    expect(ficha.heredadas).toEqual([{ seccion: "Opinión", condicion: 'P1 es "Sí"' }]);
  });
});
