import { describe, expect, it } from "vitest";
import { avisosListaDelBanco } from "./avisoListaDelBanco";
import type { XlsformEditorWorkbook } from "../types";

const libro = (filas: string[][]): XlsformEditorWorkbook =>
  ({
    survey: { columns: ["type", "name", "label"], rows: filas },
    choices: { columns: ["list_name", "name", "label"], rows: [] },
    settings: { columns: ["form_title"], rows: [["F"]] },
  }) as unknown as XlsformEditorWorkbook;

describe("avisosListaDelBanco", () => {
  it("avisa un distrito, una provincia o un país pedidos como texto", () => {
    const avisos = avisosListaDelBanco(libro([
      ["text", "distrito", "Distrito"],
      ["text", "p3", "Provincia de residencia"],
      ["text", "nac", "Nacionalidad"],
      ["select_one dist", "dist_lista", "Distrito"],
    ]));
    expect(avisos.map((a) => a.rowIndex)).toEqual([0, 1, 2]);
    expect(avisos[0]!.title).toBe("El distrito se escribe a mano");
    expect(avisos[2]!.detail).toContain("\"Países\"");
  });

  it("no avisa una pregunta larga que solo menciona el lugar ni otras preguntas de texto", () => {
    const avisos = avisosListaDelBanco(libro([
      ["text", "motivo", "¿Por qué se mudó de distrito el año pasado?"],
      ["text", "nombre", "Nombre"],
      ["integer", "distrito_anios", "Años en el distrito"],
    ]));
    expect(avisos).toEqual([]);
  });
});
