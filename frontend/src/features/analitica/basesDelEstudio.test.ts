import { describe, expect, it } from "vitest";

import type { EstudioBase } from "../../api/estudio";
import { cuentanTodos, nombreDeBase, procedenciaDeBase, type BasesDelEstudio } from "./basesDelEstudio";

const base = (nombre: string, patch: Partial<EstudioBase> = {}): EstudioBase => ({
  nombre, xlsform_file_id: "", data_file_id: "", data_ext: "xlsx", n_filas: null, n_columnas: null, ...patch,
} as EstudioBase);

// La forma de RMS: una base sin título y dos grupos repetidos.
const RMS: BasesDelEstudio = {
  default: base("default", { n_filas: 413 }),
  rpt_hhmnames: base("rpt_hhmnames", { n_filas: 1478, source_kind: "xlsx_repeat", repeat_group: "rpt_hhmnames", parent_base: "default" }),
  S1: base("S1", { n_filas: 1, source_kind: "xlsx_repeat", repeat_group: "S1", parent_base: "default" }),
};

describe("bases del estudio en los paneles de Analítica", () => {
  it("nombra cada base como Carga, nunca con el identificador default", () => {
    expect(nombreDeBase(RMS, "default")).toBe("Base única");
    expect(nombreDeBase(RMS, "rpt_hhmnames")).toBe("Rpt hhmnames");
    expect(nombreDeBase({ ...RMS, default: base("default", { source_alias: "Encuesta de hogares" }) }, "default")).toBe("Encuesta de hogares");
    // Sin la ficha del estudio, el mismo nombre que Carga daría con el identificador solo.
    expect(nombreDeBase(null, "default")).toBe("Base única");
  });

  it("un grupo repetido dice de qué base es; una base, nada", () => {
    expect(procedenciaDeBase(RMS, "rpt_hhmnames")).toBe("Grupo repetido de Base única");
    expect(procedenciaDeBase(RMS, "default")).toBeNull();
  });

  it("sin condiciones cuentan todas sus filas: casos en la base, filas en el grupo repetido", () => {
    expect(cuentanTodos(RMS, "default")).toBe("Cuentan sus 413 casos");
    expect(cuentanTodos(RMS, "rpt_hhmnames")).toBe("Cuentan sus 1,478 filas");
    expect(cuentanTodos(RMS, "S1")).toBe("Cuenta su única fila");
    // Sin conteo no se afirma una cifra.
    expect(cuentanTodos(null, "default")).toBe("Cuentan todos los casos");
  });
});
