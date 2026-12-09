import { expect, test } from "vitest";
import { generarLista, listaInicial } from "../conjoint/modeloLista";
import { generarRespaldo, respaldoInicial } from "../conjoint/modeloRespaldo";
import { generarVersiones, versionesIniciales } from "../conjoint/modeloVersiones";
import { createBlankWorkbook, getCell, insertRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";
import { conVersionesParaPapel, paraPapel } from "./versionesEnPapel";

function libro(filas: Record<string, string>[], opciones: Record<string, string>[] = []): XlsformEditorWorkbook {
  const wb = createBlankWorkbook();
  for (const f of filas) insertRecord(wb.survey, wb.survey.rows.length, f);
  for (const o of opciones) insertRecord(wb.choices, wb.choices.rows.length, o);
  return wb;
}
const fila = (wb: XlsformEditorWorkbook, nombre: string) => wb.survey.rows.findIndex((_, i) => getCell(wb.survey, i, "name") === nombre);

test("versiones al azar: cada redacción sale en su nota rotulada, antes de la pregunta, y una línea anota la versión", () => {
  const wb = conVersionesParaPapel(libro(generarVersiones(versionesIniciales("vs"))));
  const v1 = fila(wb, "vs_respuesta_v1");
  const v2 = fila(wb, "vs_respuesta_v2");
  const q = fila(wb, "vs_respuesta");
  expect(getCell(wb.survey, v1, "type")).toBe("note");
  expect(getCell(wb.survey, v1, "label")).toBe("**Versión 1:** ¿Está de acuerdo con que el Estado aumente el gasto en seguridad?");
  expect(getCell(wb.survey, v2, "label")).toBe("**Versión 2:** ¿Está de acuerdo con que el Estado aumente el gasto en seguridad, aunque eso signifique subir impuestos?");
  expect([v1 + 1, v2 + 1]).toEqual([v2, q]);
  expect(getCell(wb.survey, q, "label")).toBe("Respuesta a la versión que le tocó");
  const nota = fila(wb, "vs_version_papel");
  expect(nota).toBe(fila(wb, "vs_version") + 1);
  expect(getCell(wb.survey, nota, "type")).toBe("note");
  expect(getCell(wb.survey, nota, "label")).toContain("______ (de 1 a 2)");
});

test("lista: las dos listas salen sin filtro, rotuladas control y tratamiento", () => {
  const wb = conVersionesParaPapel(libro(generarLista(listaInicial("ls"))));
  const control = fila(wb, "ls_control");
  const tratamiento = fila(wb, "ls_tratamiento");
  expect(getCell(wb.survey, control, "relevant")).toBe("");
  expect(getCell(wb.survey, tratamiento, "relevant")).toBe("");
  expect(getCell(wb.survey, control, "label").startsWith("**Versión 1 (control):** ")).toBe(true);
  expect(getCell(wb.survey, tratamiento, "label").startsWith("**Versión 2 (tratamiento):** ")).toBe(true);
  expect(getCell(wb.survey, fila(wb, "ls_asignacion_papel"), "label")).toContain("(1 control, 2 tratamiento)");
});

test("respaldo: cada frase sale en sus versiones, sin respaldo y con cada actor, y no como ejemplo", () => {
  const d = respaldoInicial("rs");
  const { survey, choices } = generarRespaldo(d);
  const wb = paraPapel(libro(survey, choices));
  expect(fila(wb, "rs_p1_frase")).toBe(-1);
  const textos = [1, 2, 3].slice(0, d.actores.length + 1).map((k) => getCell(wb.survey, fila(wb, `rs_p1_frase_v${k}`), "label"));
  expect(textos[0]!.startsWith("**Versión 1 (sin respaldo):** ")).toBe(true);
  d.actores.forEach((actor, i) => {
    expect(textos[i + 1]!.startsWith(`**Versión ${i + 2} (${actor.trim()}):** `)).toBe(true);
    expect(textos[i + 1]).toContain(actor.trim());
  });
  for (const t of textos) {
    expect(t).not.toContain("Ejemplo:");
    expect(t).not.toContain("${");
  }
});

test("un formulario sin estos experimentos no cambia", () => {
  const wb = libro([{ type: "integer", name: "edad", label: "Edad" }]);
  expect(conVersionesParaPapel(wb)).toBe(wb);
});

test("las notas por versión no repiten la ayuda ni la obligatoriedad, y un texto fijo de papel no tapa la versión", () => {
  const filas = generarVersiones(versionesIniciales("vs")).map((f) => (f.name === "vs_respuesta" ? { ...f, hint: "Anote el número", paper_label: "Texto fijo papel" } : f));
  const wb = conVersionesParaPapel(libro([...filas, { type: "note", name: "vs_respuesta_v1", label: "Ya existía" }]));
  const v1 = wb.survey.rows.findIndex((_, i) => getCell(wb.survey, i, "label").startsWith("**Versión 1:**"));
  expect(getCell(wb.survey, v1, "name")).toBe("vs_respuesta_v1_2");
  expect(getCell(wb.survey, v1, "hint")).toBe("");
  expect(getCell(wb.survey, v1, "required")).toBe("");
  expect(getCell(wb.survey, v1, "paper_label")).toBe("");
  // La pregunta conserva su texto de papel y su ayuda.
  const q = fila(wb, "vs_respuesta");
  expect(getCell(wb.survey, q, "paper_label")).toBe("Texto fijo papel");
  expect(getCell(wb.survey, q, "hint")).toBe("Anote el número");
});

test("un experimento editado a mano que no cambia al fijar la versión no recibe la nota de versión", () => {
  const filas = generarVersiones(versionesIniciales("vs")).map((f) =>
    f.name === "vs_version" ? { ...f, calculation: f.calculation.replace(/'1'/g, "'7'").replace(/'2'/g, "'8'") } : f);
  const wb = conVersionesParaPapel(libro(filas));
  expect(fila(wb, "vs_version_papel")).toBe(-1);
});
