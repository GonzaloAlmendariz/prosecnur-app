import { describe, expect, it } from "vitest";
import type { FilaTerritorio } from "../../../api/catalogoUbigeo";
import type { XlsformEditorSheet } from "../types";
import { indiceLugares, nivelProbable, opcionesDeLugar, sugerencias, sugerirUbigeo, ubigeoDelNivel, leerNivel } from "./modeloLugar";

const T: FilaTerritorio[] = [
  { ubigeo: "150101", departamento: "LIMA", provincia: "LIMA", distrito: "LIMA" },
  { ubigeo: "150122", departamento: "LIMA", provincia: "LIMA", distrito: "MIRAFLORES" },
  { ubigeo: "040109", departamento: "AREQUIPA", provincia: "AREQUIPA", distrito: "MIRAFLORES" },
  { ubigeo: "040103", departamento: "AREQUIPA", provincia: "AREQUIPA", distrito: "CAYMA" },
  { ubigeo: "070101", departamento: "CALLAO", provincia: "CALLAO", distrito: "CALLAO" },
];
const idx = indiceLugares(T);

function hoja(filas: string[][]): XlsformEditorSheet {
  return { name: "choices", columns: ["list_name", "name", "label", "ubigeo", "zona"], rows: filas } as unknown as XlsformEditorSheet;
}

describe("pregunta de lugar en el editor", () => {
  it("lee el nivel solo si es uno de los tres", () => {
    expect(leerNivel("Distrito")).toBe("distrito");
    expect(leerNivel("region")).toBeNull();
  });
  it("el ubigeo efectivo es el escrito o el código si ya es un ubigeo del nivel; completa el cero perdido", () => {
    const ch = hoja([
      ["d", "1", "Cayma", "40103", ""],
      ["d", "150122", "Miraflores", "", "Sur"],
      ["d", "3", "Extranjero", "", ""],
      ["d", "4", "Inventado", "999999", ""],
      ["otra", "1", "No cuenta", "", ""],
    ]);
    const op = opcionesDeLugar(ch, "d", "distrito", idx);
    expect(op.map((o) => [o.codigo, o.ubigeo, o.estado, o.delCodigo])).toEqual([
      ["1", "040103", "con_area", false],
      ["150122", "150122", "con_area", true],
      ["3", "", "sin_ubigeo", false],
      ["4", "999999", "no_existe", false],
    ]);
    expect(op[1].zona).toBe("Sur");
    expect(op[0].lugar).toBe("Cayma");
  });
  it("sugiere por nombre solo cuando el nombre es único en el nivel", () => {
    expect(sugerirUbigeo("Cayma", "distrito", idx)).toBe("040103");
    // Hay un Miraflores en Lima y otro en Arequipa: no se adivina.
    expect(sugerirUbigeo("Miraflores", "distrito", idx)).toBeNull();
    expect(sugerirUbigeo("Callao", "departamento", idx)).toBe("07");
    const op = opcionesDeLugar(hoja([["d", "1", "CAYMA", "", ""], ["d", "2", "Miraflores", "", ""]]), "d", "distrito", idx);
    // Miraflores se repite, pero la otra opción cae en la provincia de Arequipa: se toma el de ahí.
    expect([...sugerencias(op, "distrito", idx)]).toEqual([[0, "040103"], [1, "040109"]]);
    const lima = opcionesDeLugar(hoja([["d", "1", "Cercado de Lima", "", ""], ["d", "2", "Miraflores", "", ""], ["d", "3", "Callao", "", ""]]), "d", "distrito", idx);
    // Lima y el Callao: dos provincias, un departamento distinto cada una; Miraflores queda sin sugerir.
    expect([...sugerencias(lima, "distrito", idx)]).toEqual([[0, "150101"], [2, "070101"]]);
  });
  it("en departamento admite también una provincia como área propia (Lima Metropolitana)", () => {
    expect(ubigeoDelNivel("1501", "departamento", idx)).toBe(true);
    expect(ubigeoDelNivel("150101", "departamento", idx)).toBe(false);
  });
  it("propone el nivel cuando todos los códigos son ubigeos de un mismo nivel (listas del banco)", () => {
    expect(nivelProbable([{ codigo: "150101" }, { codigo: "150122" }, { codigo: "99" }], idx)).toBe("distrito");
    expect(nivelProbable([{ codigo: "1" }, { codigo: "2" }], idx)).toBeNull();
  });
});
