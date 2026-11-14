// El inspector de Analítica › Variables (H22 y H23 de la segunda pasada): el
// título es la etiqueta con el código debajo y la distribución dice su base.

import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import type { DataReviewVariable } from "../../../api/analitica";
import { InspectorDeVariable, type InspectorDeVariableProps } from "./InspectorDeVariable";

function variable(patch: Partial<DataReviewVariable> = {}): DataReviewVariable {
  return {
    name: "test_real", tipo_xlsform: "select_one sino", seccion: "", included: true,
    label_actual: "¿Esta es una entrevista real o un test?", label_original: "¿Esta es una entrevista real o un test?",
    n_non_missing: 413, n_missing: 0,
    opciones: [{ code: "1", label: "Real", count: 400 }, { code: "2", label: "Test", count: 13 }],
    ...patch,
  };
}

function render(v: DataReviewVariable, etiqueta: string) {
  const props: InspectorDeVariableProps = {
    variable: v,
    etiqueta,
    etiquetaDeOpcion: (code) => v.opciones.find((o) => o.code === code)?.label ?? "",
    editables: v.opciones.length > 0,
    incluida: true,
    bloqueada: false,
    repartida: false,
    seccion: null,
    secciones: [],
    hayCambios: false,
    pendientes: 0,
    onEtiqueta: () => {},
    onEtiquetaDeOpcion: () => {},
    onSeccion: () => {},
    onRestaurar: () => {},
    onConfirmar: () => {},
    onCerrar: () => {},
  };
  return renderToStaticMarkup(<InspectorDeVariable {...props} />);
}

describe("InspectorDeVariable, segunda pasada", () => {
  it("el título es la etiqueta y el código va debajo, sin la forma 'código, etiqueta'", () => {
    const html = render(variable({ name: "name_enumerator", tipo_xlsform: "text", opciones: [], label_actual: "¿Cuál es su nombre?" }), "¿Cuál es su nombre?");
    expect(html).not.toContain("name_enumerator, ¿Cuál es su nombre?");
    expect(html).toMatch(/datos-inspector-titulo-texto[^>]*>¿Cuál es su nombre\?</);
    expect(html).toContain("<code>name_enumerator</code>");
  });

  it("la distribución lista las categorías por frecuencia con su porcentaje y la base", () => {
    const html = render(variable(), "¿Esta es una entrevista real o un test?");
    expect(html).toContain("Distribución");
    expect(html).toContain("400 (96.9 %)");
    expect(html).toContain("13 (3.1 %)");
    expect(html).toContain("Porcentaje sobre 413 casos con dato.");
    expect(html.indexOf(">Real<")).toBeLessThan(html.indexOf(">Test<"));
  });

  it("una variable de texto no dibuja una distribución que el motor no publica", () => {
    const html = render(variable({ name: "name_enumerator", tipo_xlsform: "text", opciones: [] }), "¿Cuál es su nombre?");
    expect(html).not.toContain("Distribución");
    expect(html).not.toContain("Porcentaje sobre");
  });
});
