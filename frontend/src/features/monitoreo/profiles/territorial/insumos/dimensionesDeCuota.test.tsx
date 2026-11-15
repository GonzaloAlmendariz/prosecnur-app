import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { normalizarMapeoDeDimensiones } from "../../../../../api/monitoreoTerritorialCuotas";
import { FilaDimension } from "./DimensionesDeCuota";
import { borradorDe, cambiosDe, filasDeDimensiones } from "./dimensionesModelo";

const mapeo = normalizarMapeoDeDimensiones({
  declarado: true, fase: "field",
  dimensiones: [
    { clave: "sexo", etiqueta: "Sexo", tipo: "sexo", fuente: "sex_var", columna: "Core/E2_sex", estado: "mapeada", etiqueta_pregunta: null },
    { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", niveles: [{ codigo: "cursa", etiqueta: "Cursa" }, { codigo: "no_cursa", etiqueta: "No cursa" }], fuente: "mapeo", columna: "P5_estudia", estado: "mapeada", etiqueta_pregunta: null },
  ],
  especiales: [
    { clave: "_ficha", etiqueta: "Número de ficha", fuente: "mapeo", columna: "", estado: "sin_variable", aplica: true },
    { clave: "_centro_poblado", etiqueta: "Centro poblado", fuente: "mapeo", columna: "", estado: "sin_variable", aplica: false },
  ],
  columnas: [{ nombre: "P5_estudia", ejemplo: "cursa" }, { nombre: "ficha", ejemplo: "12" }],
});

describe("Insumos › Mapeo, dimensiones de cuota", () => {
  it("sexo viene de su variable; las especiales sólo si aplican", () => {
    const filas = filasDeDimensiones(mapeo);
    expect(filas.map((f) => [f.clave, f.editable])).toEqual([["sexo", false], ["condicion", true], ["_ficha", true]]);
    const html = renderToStaticMarkup(<ul><FilaDimension fila={filas[0]} valor="" opciones={[]} deshabilitado={false} onCambiar={() => undefined} /></ul>);
    expect(html).toContain("Se lee de la variable de sexo del mapeo");
  });

  it("sin etiqueta de la pregunta no pinta la pregunta ni la reemplaza por la columna", () => {
    const fila = filasDeDimensiones(mapeo)[1];
    const html = renderToStaticMarkup(<ul><FilaDimension fila={fila} valor="P5_estudia" opciones={[]} deshabilitado={false} onCambiar={() => undefined} /></ul>);
    expect(html).not.toContain("mon-ins-dim-pregunta");
    expect(html).not.toContain("&quot;P5_estudia&quot;");
    expect(html).toContain("Valores esperados: cursa, no_cursa");
  });

  it("al guardar manda sólo lo que cambió", () => {
    const filas = filasDeDimensiones(mapeo);
    const b = { ...borradorDe(filas), _ficha: "ficha" };
    expect(cambiosDe(filas, b)).toEqual({ _ficha: "ficha" });
    expect(cambiosDe(filas, { ...b, condicion: "" })).toEqual({ _ficha: "ficha", condicion: "" });
  });
});
