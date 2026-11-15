import { describe, expect, it } from "vitest";

import { normalizarCuotasDeclaradas, normalizarMapeoDeDimensiones } from "./monitoreoTerritorialCuotas";

describe("mapeo de dimensiones (ADR 0147 §8)", () => {
  const crudo = {
    ok: true, fase: "field", declarado: true,
    dimensiones: [
      { clave: "sexo", etiqueta: "Sexo", tipo: "sexo", fuente: "sex_var", columna: "Core/E2_sex", estado: "mapeada", etiqueta_pregunta: "Sexo de la persona" },
      { clave: "condicion", etiqueta: "Condición de estudio", tipo: "categorica", niveles: [{ codigo: "cursa", etiqueta: "Cursa" }], fuente: "mapeo", columna: "P5_estudia", estado: "columna_ausente", etiqueta_pregunta: null },
      { clave: "nacimiento", etiqueta: "Lugar de nacimiento", tipo: "categorica", niveles: [], fuente: "mapeo", columna: "P6", estado: "mapeada", etiqueta_pregunta: "P6" },
    ],
    especiales: [{ clave: "_ficha", etiqueta: "Número de ficha", tipo: "operativa", fuente: "mapeo", columna: "", estado: "sin_variable", etiqueta_pregunta: null, aplica: true }],
    filtro_edad: {}, mapeo: [], columnas: [{ nombre: "P5_estudia", ejemplo: "1", no_vacios: 10, cobertura: 0.5 }],
  };

  it("sin etiqueta de la pregunta no muestra el nombre de la columna en su lugar", () => {
    const m = normalizarMapeoDeDimensiones(crudo);
    expect(m.dimensiones.map((d) => d.etiquetaPregunta)).toEqual(["Sexo de la persona", null, null]);
    expect(m.dimensiones[1].estado).toBe("columna_ausente");
    expect(m.especiales[0]).toMatchObject({ clave: "_ficha", aplica: true, tipo: "operativa" });
    expect(m.mapeo).toEqual({});
    expect(m.filtroEdad).toBeNull();
  });

  it("un tablero sin dimensiones declaradas no se lee como declarado", () => {
    expect(normalizarCuotasDeclaradas({ kind: "cuotas", zonas: [] })).toBeNull();
    expect(normalizarCuotasDeclaradas({ kind: "ump", schema: "monitoreo_territorial_cuotas_v2" })).toBeNull();
  });
});
