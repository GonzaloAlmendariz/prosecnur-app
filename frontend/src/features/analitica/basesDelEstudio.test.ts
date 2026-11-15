import { describe, expect, it } from "vitest";

import type { EstudioBase } from "../../api/estudio";
import { cuentanTodos, etiquetasDeGrupos, madresDeGrupos, nombreDeBase, procedenciaDeBase, type BasesDelEstudio, type FichasDelEstudio } from "./basesDelEstudio";

const base = (nombre: string, patch: Partial<EstudioBase> = {}): EstudioBase => ({
  nombre, xlsform_file_id: "", data_file_id: "", data_ext: "xlsx", n_filas: null, n_columnas: null, ...patch,
} as EstudioBase);

// La forma de RMS: una base sin título y dos grupos repetidos.
const BASES_RMS: BasesDelEstudio = {
  default: base("default", { n_filas: 413, data_file_name: "Base RMS 2026 para procesamiento.xlsx" }),
  rpt_hhmnames: base("rpt_hhmnames", { n_filas: 1478, source_kind: "xlsx_repeat", repeat_group: "rpt_hhmnames", parent_base: "default" }),
  S1: base("S1", { n_filas: 1, source_kind: "xlsx_repeat", repeat_group: "S1", parent_base: "default" }),
};
const RMS: FichasDelEstudio = { bases: BASES_RMS, grupos: {} };
const RMS_CON_ETIQUETAS: FichasDelEstudio = { bases: BASES_RMS, grupos: { rpt_hhmnames: "Lista de los miembros del hogar" } };
const UNA_BASE: FichasDelEstudio = { bases: { default: base("default", { n_filas: 413, data_file_name: "Base RMS 2026.xlsx" }) }, grupos: {} };

describe("bases del estudio en los paneles de Analítica", () => {
  it("nombra cada base como Carga, nunca con el identificador default", () => {
    expect(nombreDeBase(UNA_BASE, "default")).toBe("Base única");
    expect(nombreDeBase({ bases: { default: base("default", { source_alias: "Encuesta de hogares" }) }, grupos: {} }, "default")).toBe("Encuesta de hogares");
    // Sin la ficha del estudio, el mismo nombre que Carga daría con el identificador solo.
    expect(nombreDeBase(null, "default")).toBe("Base única");
  });

  it("con varias bases la principal no es \"Base única\" y el grupo lleva la etiqueta del formulario (H11 de la oleada 5)", () => {
    expect(nombreDeBase(RMS, "default")).toBe("Base RMS 2026 para procesamiento");
    expect(nombreDeBase(RMS_CON_ETIQUETAS, "rpt_hhmnames")).toBe("Lista de los miembros del hogar");
    // Sin etiqueta en el formulario, el nombre de Carga.
    expect(nombreDeBase(RMS, "rpt_hhmnames")).toBe("Rpt hhmnames");
    expect(procedenciaDeBase(RMS_CON_ETIQUETAS, "rpt_hhmnames")).toBe("Grupo repetido de Base RMS 2026 para procesamiento");
  });

  it("las etiquetas de grupo salen de los begin_repeat y no repiten el identificador", () => {
    expect(etiquetasDeGrupos([
      { name: "rpt_hhmnames", label: "Lista de los miembros del hogar", is_repeat: true },
      { name: "S1", label: "S1", is_repeat: true },
      { name: "intro", label: "Introducción", is_repeat: false },
    ])).toEqual({ rpt_hhmnames: "Lista de los miembros del hogar" });
    expect(madresDeGrupos(BASES_RMS)).toEqual(["default"]);
    expect(madresDeGrupos(UNA_BASE.bases)).toEqual([]);
  });

  it("un grupo repetido dice de qué base es; una base, nada", () => {
    expect(procedenciaDeBase(RMS, "default")).toBeNull();
    expect(procedenciaDeBase({ bases: { ...BASES_RMS, default: base("default", { n_filas: 413 }) }, grupos: {} }, "rpt_hhmnames")).toBe("Grupo repetido de Base principal");
  });

  it("sin condiciones cuentan todas sus filas: casos en la base, filas en el grupo repetido", () => {
    expect(cuentanTodos(RMS, "default")).toBe("Cuentan sus 413 casos");
    expect(cuentanTodos(RMS, "rpt_hhmnames")).toBe("Cuentan sus 1,478 filas");
    expect(cuentanTodos(RMS, "S1")).toBe("Cuenta su única fila");
    // Sin conteo no se afirma una cifra.
    expect(cuentanTodos(null, "default")).toBe("Cuentan todos los casos");
  });
});
