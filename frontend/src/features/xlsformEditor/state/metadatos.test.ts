import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { ALTA_INICIO_FIN, insertarMetadatos, metadatosDeClave } from "./metadatos";

const wb = (rows: string[][]): XlsformEditorWorkbook => ({
  survey: { columns: ["type", "name", "label"], rows },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_title"], rows: [["Demo"]] },
});

describe("metadatos desde Añadir pieza (2026-12-01)", () => {
  it("el atajo agrega inicio y fin al comienzo, sin etiqueta", () => {
    const d = wb([["text", "p1", "P1"]]);
    const r = insertarMetadatos(d, metadatosDeClave(ALTA_INICIO_FIN));
    expect(r.agregados).toEqual(["start", "end"]);
    expect(d.survey.rows).toEqual([["start", "start", ""], ["end", "end", ""], ["text", "p1", "P1"]]);
  });
  it("no repite uno que ya existe y agrega después de los que encabezan", () => {
    const d = wb([["start", "start", ""], ["text", "p1", "P1"]]);
    const r = insertarMetadatos(d, ["start", "end", "today"]);
    expect(r.agregados).toEqual(["end", "today"]);
    expect(d.survey.rows.map((x) => x[1])).toEqual(["start", "end", "today", "p1"]);
  });
  it("una clave que no es metadato no pide ninguno", () => {
    expect(metadatosDeClave("text")).toEqual([]);
    expect(metadatosDeClave("deviceid")).toEqual(["deviceid"]);
  });
});
