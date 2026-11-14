/**
 * A11 (segunda pasada, 2026-11-14). El motor marca `lista_sin_opciones` en una
 * variable cuya lista no está en la hoja de opciones (una lista armada en campo)
 * y codigos-especiales declara `conteo`. Los dos se leen aquí, no se deducen en
 * la pantalla.
 */
import { describe, expect, it } from "vitest";

import { normalizarCodigosEspeciales, normalizarVariablesInstrumento } from "./analitica";

describe("normalizarVariablesInstrumento", () => {
  it("lee lista_sin_opciones como booleano, también desempacado de un vector", () => {
    const vars = normalizarVariablesInstrumento([
      { name: "respondent", label: "Persona", tipo: "select_one", list_name: "${HH01_2_aux}", lista_sin_opciones: true },
      { name: "sexo", label: "Sexo", tipo: "select_one", list_name: "sexo", lista_sin_opciones: [true] },
      { name: "edad", label: "Edad", tipo: "integer", list_name: "" },
      { name: "p1", label: "P1", tipo: "select_one", list_name: "si_no", lista_sin_opciones: "true" },
    ]);
    expect(vars.map((v) => v.lista_sin_opciones)).toEqual([true, true, false, false]);
    expect(vars[0]).toMatchObject({ name: "respondent", list_name: "${HH01_2_aux}" });
  });

  it("descarta lo que no es una variable y conserva los demás campos", () => {
    const vars = normalizarVariablesInstrumento([null, 3, { name: "p1", label: "P1", tipo: "select_one", list_name: "l", list_ordinal_auto: true }]);
    expect(vars).toHaveLength(1);
    expect(vars[0].list_ordinal_auto).toBe(true);
    expect(normalizarVariablesInstrumento(undefined)).toEqual([]);
  });
});

describe("normalizarCodigosEspeciales", () => {
  const codigo = { codigo: "98", etiqueta: "No sé", etiquetas: ["No sé"], n_listas: 2 };

  it("usa el conteo que declara el motor", () => {
    expect(normalizarCodigosEspeciales({ codigos: [codigo], conteo: "sin_preparar" }).conteo).toBe("sin_preparar");
    expect(normalizarCodigosEspeciales({ codigos: [codigo], conteo: ["por_base"] }).conteo).toBe("por_base");
    expect(normalizarCodigosEspeciales({ codigos: [], conteo: "sin_codigos" }).conteo).toBe("sin_codigos");
  });

  it("sin conteo declarado lo deduce del uso por base", () => {
    expect(normalizarCodigosEspeciales({ codigos: [] }).conteo).toBe("sin_codigos");
    expect(normalizarCodigosEspeciales({ codigos: [codigo] }).conteo).toBe("sin_preparar");
    const conUso = { ...codigo, por_base: [{ base: "default", n_preguntas: 3, n_con_casos: 1 }] };
    const leidos = normalizarCodigosEspeciales({ codigos: [conUso], conteo: "otro" });
    expect(leidos.conteo).toBe("por_base");
    expect(leidos.codigos[0].por_base).toEqual([{ base: "default", n_preguntas: 3, n_con_casos: 1 }]);
  });
});
