// Bloque "Ubicar la encuesta". Mata: leer preguntas de una repetición (sus datos vienen por vuelta), una ruta sin el
// grupo que contiene la pregunta, un filtro que no compara con el código que escribe el supervisor, un mapa sin el
// punto, respuestas clave editables o sin su lista, y nombres que chocan con los del formulario de control.
import { describe, expect, test } from "vitest";
import { rowToRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";
import { codigoProbable, gpsProbable, insertarUbicarEncuesta, preguntasDeEncuesta } from "./ubicarEncuesta";

function libro(filas: string[][], opciones: string[][] = []): XlsformEditorWorkbook {
  return {
    survey: { name: "survey", columns: ["type", "name", "label"], rows: filas },
    choices: { name: "choices", columns: ["list_name", "name", "label"], rows: opciones },
    settings: { name: "settings", columns: [], rows: [] },
  };
}
const filas = (wb: XlsformEditorWorkbook) => wb.survey.rows.map((_, i) => rowToRecord(wb.survey, i));

const encuesta = () => libro([
  ["text", "codigo", "Código"],
  ["geopoint", "gps", "Ubicación"],
  ["begin_group", "datos", "Datos"],
  ["select_one sexo", "sexo", "Sexo del jefe"],
  ["integer", "edad", "Edad"],
  ["note", "nota", "Gracias"],
  ["end_group", "", ""],
  ["begin_repeat", "personas", "Personas"],
  ["text", "nombre", "Nombre"],
  ["end_repeat", "", ""],
], [["sexo", "1", "Hombre"], ["sexo", "2", "Mujer"]]);

describe("preguntasDeEncuesta", () => {
  test("con su ruta de grupo, sin notas ni repeticiones", () => {
    const p = preguntasDeEncuesta(encuesta());
    expect(p.map((x) => x.ruta)).toEqual(["codigo", "gps", "datos/sexo", "datos/edad"]);
    expect(codigoProbable(p)).toBe("codigo");
    expect(gpsProbable(p)).toBe("gps");
  });
});

describe("insertarUbicarEncuesta", () => {
  test("código, conteo, punto en el mapa y respuestas de solo lectura", () => {
    const control = libro([["text", "supervisor", "Supervisor"]], [["sexo", "h", "Hombre"]]);
    const r = insertarUbicarEncuesta(control, 1, { formId: "f1", encuesta: encuesta(), codigoEnEncuesta: "codigo", codigoEnControl: null, gps: "gps", clave: ["sexo", "edad"] });
    expect(r).toEqual({ rowIndex: 2 });
    const f = filas(control);
    expect(f[1]).toMatchObject({ type: "xml-external", name: "encuesta", pulso_formulario: "f1" });
    expect(f[3]).toMatchObject({ type: "text", name: "codigo_encuesta", required: "yes" });
    expect(f[4]!.calculation).toBe("if(${codigo_encuesta} = '', 0, count(instance('encuesta')/root/data[codigo = ${codigo_encuesta}]))");
    const punto = f.find((x) => x.name === "enc_punto")!;
    expect(punto).toMatchObject({ type: "geopoint", read_only: "yes", calculation: "${enc_gps}" });
    expect(f.find((x) => x.name === "enc_gps")!.calculation).toBe("instance('encuesta')/root/data[codigo = ${codigo_encuesta}][position()=1]/gps");
    expect(f.find((x) => x.name === "enc_mapa")!.label).toContain("query=${enc_lat},${enc_lon}");
    // La lista "sexo" del control es otra: la de la encuesta entra con otro nombre.
    const sexo = f.find((x) => x.name === "enc_sexo")!;
    expect(sexo).toMatchObject({ type: "select_one sexo_encuesta", read_only: "yes" });
    expect(sexo.calculation).toBe("instance('encuesta')/root/data[codigo = ${codigo_encuesta}][position()=1]/datos/sexo");
    expect(f.find((x) => x.name === "enc_edad")!.type).toBe("integer");
    expect(control.choices.rows.filter((o) => o[0] === "sexo_encuesta")).toHaveLength(2);
    // Cierra el grupo y sigue con lo del supervisor.
    const fin = f.findIndex((x) => x.type === "end_group");
    expect(f.slice(fin + 1).map((x) => x.name)).toEqual(["encontro_lugar", "observaciones"]);
  });

  test("usa el código que ya pide el formulario y no duplica observaciones", () => {
    const control = libro([["text", "cod_ump", "UMP"], ["text", "observaciones", "Notas"]]);
    insertarUbicarEncuesta(control, 2, { formId: "f1", encuesta: encuesta(), codigoEnEncuesta: "codigo", codigoEnControl: "cod_ump", gps: null, clave: [] });
    const f = filas(control);
    expect(f.some((x) => x.name === "codigo_encuesta")).toBe(false);
    expect(f.some((x) => x.name === "enc_punto")).toBe(false);
    expect(f.find((x) => x.name === "enc_n")!.calculation).toContain("[codigo = ${cod_ump}]");
    expect(f.filter((x) => x.name.startsWith("observaciones"))).toHaveLength(1);
  });

  test("dos respuestas con la misma lista usan una sola copia", () => {
    const enc = libro([["text", "codigo", "Código"], ["select_one sexo", "sexo_jefe", "Jefe"], ["select_one sexo", "sexo_conyuge", "Cónyuge"]], [["sexo", "1", "Hombre"], ["sexo", "2", "Mujer"]]);
    const control = libro([["text", "a", "A"]], [["sexo", "h", "Hombre"]]);
    insertarUbicarEncuesta(control, 1, { formId: "f1", encuesta: enc, codigoEnEncuesta: "codigo", codigoEnControl: null, gps: null, clave: ["sexo_jefe", "sexo_conyuge"] });
    expect(control.choices.rows.map((o) => o[0])).toEqual(["sexo", "sexo_encuesta", "sexo_encuesta", "si_no", "si_no"]);
    expect(filas(control).filter((x) => x.type === "select_one sexo_encuesta")).toHaveLength(2);
  });

  test("una lista si_no con otras opciones no se reutiliza", () => {
    const control = libro([["text", "a", "A"]], [["si_no", "a", "Pendiente"], ["si_no", "b", "Completado"]]);
    insertarUbicarEncuesta(control, 1, { formId: "f1", encuesta: encuesta(), codigoEnEncuesta: "codigo", codigoEnControl: null, gps: null, clave: [] });
    expect(filas(control).find((x) => x.name === "encontro_lugar")!.type).toBe("select_one si_no_2");
    expect(control.choices.rows.filter((o) => o[0] === "si_no_2")).toEqual([["si_no_2", "1", "Sí"], ["si_no_2", "2", "No"]]);
    const igual = libro([["text", "a", "A"]], [["si_no", "1", "Sí"], ["si_no", "2", "No"]]);
    insertarUbicarEncuesta(igual, 1, { formId: "f1", encuesta: encuesta(), codigoEnEncuesta: "codigo", codigoEnControl: null, gps: null, clave: [] });
    expect(filas(igual).find((x) => x.name === "encontro_lugar")!.type).toBe("select_one si_no");
    expect(igual.choices.rows).toHaveLength(2);
  });

  test("sin pregunta de código no escribe nada", () => {
    const control = libro([["text", "a", "A"]]);
    const r = insertarUbicarEncuesta(control, 1, { formId: "f1", encuesta: encuesta(), codigoEnEncuesta: "nada", codigoEnControl: null, gps: null, clave: [] });
    expect("error" in r).toBe(true);
    expect(control.survey.rows).toHaveLength(1);
  });
});
