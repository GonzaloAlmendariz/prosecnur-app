// La ficha de una pregunta de orden (rank). Mata: tratarla como un campo sin opciones (sin su lista, sin "Cambiar de
// lista") y la fila de filtro que dice que no aplica aunque la pregunta filtra sus opciones.
import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { ProveedorReglas } from "../../kit";
import { alcanceDeLectura } from "../../kit/alcanceLectura";
import { buildXlsformIndex } from "../../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../../types";
import { FichaConstructor, type AccionesFicha } from "./FichaConstructor";
import { esSeleccion, tieneOpciones } from "./modeloFicha";

const wb: XlsformEditorWorkbook = {
  survey: {
    name: "survey",
    columns: ["type", "name", "label", "required", "relevant", "constraint", "constraint_message", "calculation", "appearance", "choice_filter"],
    rows: [
      ["select_multiple vias", "acude", "¿A dónde acudes?", "", "", "", "", "", "", ""],
      ["rank vias", "acude_orden", "Ordena las que marcaste", "", "", "", "", "", "", "selected(${acude}, name)"],
      ["rank vias", "orden_libre", "Ordena todas", "", "", "", "", "", "", ""],
      ["integer", "edad", "Edad", "", "", "", "", "", "", ""],
    ],
  },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [["vias", "1", "Medios oficiales"], ["vias", "2", "Mi facultad"], ["vias", "3", "Un docente"]] },
  settings: { name: "settings", columns: [], rows: [] },
};
const idx = buildXlsformIndex(wb);
const scope = alcanceDeLectura(idx.structure, idx.catalogs);
const nada = () => undefined;
const acciones: AccionesFicha = {
  campo: nada, tipo: nada, obligatoria: nada, asignarLista: nada, crearLista: nada, duplicar: nada, moverASeccion: nada,
  eliminar: nada, alternarRepeticion: nada, seleccionarFila: nada, irPestana: nada, ajuste: nada, editarFormulario: nada,
};
function ficha(name: string) {
  const node = idx.structure.outline.find((n) => n.name === name)!;
  const choices = idx.catalogs.find((c) => c.listName === node.typeInfo.listName)?.items ?? [];
  return renderToStaticMarkup(
    <ProveedorReglas structure={idx.structure} scope={scope} survey={wb.survey}>
      <FichaConstructor workbook={wb} structure={idx.structure} selection={{ kind: "survey", rowIndex: node.rowIndex }} node={node}
        settingsRecord={null} choices={choices} catalogs={idx.catalogs} usosPorLista={new Map([["vias", 3]])} diagnostics={[]} acciones={acciones} />
    </ProveedorReglas>,
  );
}

test("una pregunta de orden tiene opciones, aunque no es de selección", () => {
  expect(tieneOpciones("rank")).toBe(true);
  expect(esSeleccion("rank")).toBe(false);
  expect(tieneOpciones("integer")).toBe(false);
});

test("la ficha de una pregunta de orden muestra su lista y deja cambiarla", () => {
  const html = ficha("orden_libre");
  expect(html).toContain('aria-label="Opciones de vias"');
  expect(html).toContain("Medios oficiales");
  expect(html).toContain("Cambiar de lista");
  expect(html).not.toContain("Lo que acepta está en Reglas");
});

test("la fila de filtro aplica: lee el que tiene o dice que muestra todas", () => {
  expect(ficha("acude_orden")).not.toContain("Solo en preguntas con opciones");
  expect(ficha("orden_libre")).toContain("Muestra todas sus opciones");
  // En un campo sin lista sigue sin aplicar.
  expect(ficha("edad")).toContain("Solo en preguntas con opciones");
});

test('"Vista previa" pinta las opciones de una pregunta de orden con su glifo', () => {
  const html = ficha("orden_libre");
  expect(html).toContain("xfh-vista__marca is-orden");
  expect(html).toMatch(/xfh-vista__ops[^>]*>.*Mi facultad/s);
  // Una de selección conserva el suyo.
  expect(ficha("acude")).toContain("xfh-vista__marca is-cuad");
});
