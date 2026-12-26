/**
 * H18 (segunda pasada, P8): mientras se averiguaba el escritor del SAV, Base final
 * afirmaba "El motor que guarda la lectura dentro del SAV no está disponible" y
 * después lo cambiaba. Ahora dice "Comprobando" hasta saberlo. La tabla de la
 * lectura para SPSS muestra el tipo con el nombre que ve el analista.
 */
import { describe, expect, it } from "vitest";

import type { BasesMetadataVariable } from "../../../api/analitica";
import {
  NOTA_SAV_COMPROBANDO,
  NOTA_SAV_EMBEBIDO,
  NOTA_SAV_SIN_LECTURA,
  NOTA_SAV_SIN_MOTOR,
  notaDelSav,
  tipoDeLaVariable,
  variablesQueCoinciden,
} from "./modeloDeBaseFinal";

const variable = (name: string, tipo_xlsform: string | null, label = ""): BasesMetadataVariable => ({
  name, label, tipo_xlsform, inferred_measure: "nominal", inferred_format_spss: "auto", has_labels: false,
});

describe("nota del archivo SAV", () => {
  it("mientras se averigua dice Comprobando y no afirma que falta el motor", () => {
    const nota = notaDelSav({ estado: "leyendo" });
    expect(nota).toBe(NOTA_SAV_COMPROBANDO);
    expect(nota).toMatch(/^Comprobando/);
    expect(nota).not.toMatch(/no está disponible|no pueden/);
  });

  it("con el escritor que guarda las etiquetas, las promete dentro del archivo", () => {
    expect(notaDelSav({ estado: "listo", variables: [], writer: { engine: "pyreadstat", ok: true } })).toBe(NOTA_SAV_EMBEBIDO);
    expect(notaDelSav({ estado: "listo", variables: [], writer: { engine: "haven", ok: true } })).toBe(NOTA_SAV_EMBEBIDO);
  });

  it("si la medida no va dentro, lo dice sin negar las etiquetas ni nombrar al motor", () => {
    const nota = notaDelSav({ estado: "listo", variables: [], writer: { engine: "haven", ok: false, fallback: true, message: "fallback a haven + .sps" } });
    expect(nota).toBe(NOTA_SAV_SIN_MOTOR);
    expect(nota).not.toMatch(/motor|haven|pyreadstat/i);
    expect(notaDelSav({ estado: "listo", variables: [], writer: null })).toBe(NOTA_SAV_SIN_MOTOR);
  });

  it("si la lectura falla, lo dice como no comprobado", () => {
    expect(notaDelSav({ estado: "error", detalle: "500" })).toBe(NOTA_SAV_SIN_LECTURA);
  });
});

describe("tipo y búsqueda de la lectura para SPSS", () => {
  it("nombra el tipo como lo ve el analista, no como el XLSForm", () => {
    expect(tipoDeLaVariable({ tipo_xlsform: "calculate" }).nombre).toBe("Calculada");
    expect(tipoDeLaVariable({ tipo_xlsform: "select_one sexo" }).nombre).toBe("Única");
    expect(tipoDeLaVariable({ tipo_xlsform: "select_multiple m" }).nombre).toBe("Múltiple");
    expect(tipoDeLaVariable({ tipo_xlsform: null }).nombre).toBe("De la base");
  });

  it("busca por nombre, etiqueta o tipo sin tildes ni mayúsculas", () => {
    const vs = [variable("edad", "integer", "Edad del jefe"), variable("sexo", "select_one s", "Sexo"), variable("total", "calculate")];
    expect(variablesQueCoinciden(vs, "JEFE").map((v) => v.name)).toEqual(["edad"]);
    expect(variablesQueCoinciden(vs, "unica").map((v) => v.name)).toEqual(["sexo"]);
    expect(variablesQueCoinciden(vs, "calculada").map((v) => v.name)).toEqual(["total"]);
    expect(variablesQueCoinciden(vs, "  ")).toHaveLength(3);
  });
});
