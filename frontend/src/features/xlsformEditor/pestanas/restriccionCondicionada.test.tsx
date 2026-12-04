// Marca de restricción condicionada (ítem 6 del checklist del armador por piezas): el ícono va en la fila de la
// lista, con el nombre oculto y un title, y en la cabecera del detalle con el rótulo visible. Una restricción sin
// "Se exige solo cuando" no lleva ninguna de las dos.
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { buildXlsformIndex } from "../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../types";
import type { LogicScope } from "../logic";
import { leerRestriccion } from "./piezas/modelo/lector";
import { contextoDesdeFormulario } from "./piezas/contextoFormulario";
import { PestanaRestricciones } from "./PestanaRestricciones";
import { esRestriccionCondicionada } from "./restriccionCondicionada";

const COND = "if(${edad} >= 18, . > 0, true())";
const libro = {
  survey: {
    columns: ["type", "name", "label", "constraint", "constraint_message"],
    rows: [
      ["integer", "edad", "Edad", ". >= 0 and . <= 120", "Edad entre 0 y 120"],
      ["integer", "hijos", "Número de hijos", COND, "Debe ser mayor que 0"],
    ],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_id"], rows: [["prueba"]] },
} as XlsformEditorWorkbook;

const { structure, catalogs } = buildXlsformIndex(libro);
const scope: LogicScope = {
  variables: structure.outline
    .filter((n) => n.name && n.kind !== "section" && n.kind !== "repeat")
    .map((n) => ({ rowIndex: n.rowIndex, name: n.name, label: n.label, baseType: n.typeInfo.base })),
  catalogsByListName: new Map(),
  allowCurrent: false,
};
const nada = () => {};
const pintar = (seleccionada: string) =>
  renderToStaticMarkup(
    <PestanaRestricciones structure={structure} scope={scope} seleccionada={seleccionada} onSeleccionar={nada} onEditar={nada}
      onCampo={nada} onCampos={nada} catalogs={catalogs} />,
  );
const filas = (html: string) => html.match(/<button[^>]*class="xfp-item[^"]*"[\s\S]*?<\/button>/g) ?? [];

describe("esRestriccionCondicionada", () => {
  it("reconoce la forma que escribe el armador, con true() y con true", () => {
    expect(esRestriccionCondicionada(COND)).toBe(true);
    expect(esRestriccionCondicionada("if(${edad} >= 18, . > 0, true)")).toBe(true);
    expect(esRestriccionCondicionada("  if( ${a} = ‘1’ , . > 0 , true() ) ")).toBe(true);
  });
  it("no marca reglas simples, un if con otra rama ni texto que no se lee", () => {
    for (const t of ["", ". > 0", ". >= 0 and . <= 120", "if(${edad} >= 18, . > 0, false())", "if(${a} = 1, 2, 3) = 2", "if(", null, undefined]) {
      expect(esRestriccionCondicionada(t)).toBe(false);
    }
  });
  it("coincide con el lector del armador: condicionada si y solo si lee un cuando", () => {
    const nodo = structure.outline.find((n) => n.name === "hijos")!;
    const ctx = contextoDesdeFormulario(structure, nodo, catalogs, "restriccion");
    for (const t of [COND, ". > 0", ". >= 0 and . <= 120", "if(${edad} >= 18, . > 0 and . < 20, true())"]) {
      const r = leerRestriccion(t, ctx);
      expect(r).not.toBeNull();
      expect(esRestriccionCondicionada(t)).toBe(r!.cuando !== null);
    }
  });
});

describe("Restricciones: marca de condicionada", () => {
  it("la fila de la condicionada lleva el ícono con nombre oculto y title; la otra no", () => {
    const [edad, hijos] = filas(pintar("hijos"));
    expect(hijos).toContain('class="xfp-cond" title="Se exige solo cuando se cumple una condición"');
    expect(hijos).toContain('<span class="pulso-sr-only">Condicionada</span>');
    expect(hijos).toContain("xfp-ico-cond");
    expect(hijos).toContain("con-marca");
    expect(edad).not.toContain("xfp-ico-cond");
    expect(edad).not.toContain("con-marca");
  });
  it("la cabecera de la condicionada dice Condicionada a la vista; la de una regla simple no", () => {
    const cabecera = (html: string) => html.match(/<span class="xfp-encabezado__ruta">[\s\S]*?<\/span><h2/)?.[0] ?? "";
    expect(cabecera(pintar("hijos"))).toMatch(/<span class="xfp-etiqueta-cond"><svg[^>]*xfp-ico-cond[\s\S]*?<\/svg> Condicionada<\/span>/);
    expect(cabecera(pintar("edad"))).not.toContain("Condicionada");
  });
});
