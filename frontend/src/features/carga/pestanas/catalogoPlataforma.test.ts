import { describe, expect, it } from "vitest";
import type { ItemCatalogo } from "../plataforma/modeloPlataforma";
import { conteoDelCatalogo, filtrarCatalogo, modificadoEl, respuestasDe } from "./catalogoPlataforma";

const item = (id: string, titulo: string, alias: string | null = null, respuestas: number | null = null) =>
  ({ id, titulo, alias, respuestas }) as ItemCatalogo;

describe("catálogo de una plataforma", () => {
  it("busca por nombre, apodo o identificador, con todas las palabras", () => {
    const items = [item("10", "Egresados 2026", "Contabilidad"), item("11", "Docentes 2026"), item("12", "Egresados 2025")];
    const ids = (q: string) => filtrarCatalogo(items, q).map((i) => i.id);
    expect(ids("")).toEqual(["10", "11", "12"]);
    expect(ids("egresados 2026")).toEqual(["10"]);
    expect(ids("CONTABILIDAD")).toEqual(["10"]);
    expect(ids("11")).toEqual(["11"]);
  });

  it("cuenta con su sustantivo y dice cuántas quedan al filtrar", () => {
    expect(conteoDelCatalogo("surveymonkey", 1, 1)).toBe("1 encuesta");
    expect(conteoDelCatalogo("kobo", 4, 36)).toBe("4 de 36 proyectos");
  });

  it("la fecha es el día del archivo, sin correrse por la zona horaria", () => {
    expect(modificadoEl("kobo", "2026-02-01T00:30:00Z")).toMatch(/^Modificado el 1 feb/);
    expect(modificadoEl("surveymonkey", "2026-02-01")).toMatch(/^Modificada el 1 feb/);
    expect(modificadoEl("kobo", null)).toBe("");
  });

  it("sin conteo de respuestas no escribe uno", () => {
    expect(respuestasDe(item("1", "x", null, 1))).toBe("1 respuesta");
    expect(respuestasDe(item("1", "x"))).toBe("");
  });
});
