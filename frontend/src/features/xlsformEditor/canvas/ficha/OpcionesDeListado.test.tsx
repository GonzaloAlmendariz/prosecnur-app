// @vitest-environment happy-dom
// Elegir a un miembro del listado desde la ficha (C4). Mata: ofrecer preguntas que no están en una repetición o que
// vienen después, y escribir la lista sin `${…}`.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseBuilderStructure } from "../../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../../types";
import { ElegirListado, preguntasDeListado } from "./OpcionesDeListado";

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

const wb: XlsformEditorWorkbook = {
  survey: {
    columns: ["type", "name", "label"],
    rows: [
      ["text", "hogar", "Código del hogar"],
      ["begin_repeat", "miembros", "Miembros del hogar"],
      ["text", "nombre", "Nombre"],
      ["integer", "edad", "Edad"],
      ["end_repeat", "", ""],
      ["select_one jefes", "jefe", "¿Quién es el jefe de hogar?"],
      ["text", "despues", "Otro texto"],
    ],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: [], rows: [] },
} as unknown as XlsformEditorWorkbook;

describe("opciones desde un listado en la ficha (C4)", () => {
  it("ofrece solo los textos de una repetición anterior", () => {
    const s = parseBuilderStructure(wb.survey);
    const fila = s.outline.find((n) => n.name === "jefe")!.rowIndex;
    expect(preguntasDeListado(s, fila).map((p) => [p.name, p.repeticion])).toEqual([["nombre", "Miembros del hogar"]]);
  });

  it("elegir escribe la lista como ${nombre}", () => {
    const onElegir = vi.fn();
    act(() => root.render(<ElegirListado candidatas={[{ name: "nombre", texto: "Nombre", repeticion: "Miembros" }]} onElegir={onElegir} />));
    act(() => (host.querySelector("button") as HTMLButtonElement).click());
    act(() => (host.querySelectorAll("button")[1] as HTMLButtonElement).click());
    expect(onElegir).toHaveBeenCalledWith("${nombre}");
  });
});
