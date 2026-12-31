// Bloques listos (flujos 2026-12-07). Mata: el listado sin su total o sin la lista de sexo, una lista "sexo" ajena que
// se pisa, nombres que chocan con los del formulario, "preguntas por persona" que no recorre el listado o no trae el
// nombre, que se cree sin listado antes, y una cascada sin las preguntas hijas o sin su filtro.
import { describe, expect, test } from "vitest";
import { getCell, rowToRecord } from "../parsing/sheetUtils";
import type { XlsformEditorWorkbook } from "../types";
import { BLOQUES, insertarCascada, insertarListadoPersonas, insertarPorPersona, listadoAnterior } from "./bloquesListos";
import { familiaDeAlta, baseDeClave } from "../shell/familiasAlta";
import { itemsInsertar } from "../outline/tiposInsertables";

function libro(filas: string[][] = [["text", "q0", "Antes"]], opciones: string[][] = []): XlsformEditorWorkbook {
  return {
    survey: { name: "survey", columns: ["type", "name", "label"], rows: filas },
    choices: { name: "choices", columns: ["list_name", "name", "label"], rows: opciones },
    settings: { name: "settings", columns: [], rows: [] },
  };
}
const filas = (wb: XlsformEditorWorkbook) => wb.survey.rows.map((_, i) => rowToRecord(wb.survey, i));

describe("insertarListadoPersonas", () => {
  test("repetición con nombre, sexo y edad, y el total después", () => {
    const wb = libro();
    const r = insertarListadoPersonas(wb, 1);
    expect(r).toEqual({ rowIndex: 1 });
    const f = filas(wb);
    expect(f.map((x) => x.type)).toEqual(["text", "begin_repeat", "text", "select_one sexo", "integer", "end_repeat", "calculate"]);
    expect(f[3]!.label).toBe("Sexo de ${nombre}");
    expect(f[4]!.constraint).toBe(". >= 0 and . <= 110");
    expect(f[6]!.calculation).toBe("count(${personas})");
    expect(wb.choices.rows).toEqual([["sexo", "1", "Hombre"], ["sexo", "2", "Mujer"]]);
  });
  test("no choca con nombres ni pisa una lista sexo distinta", () => {
    const wb = libro([["text", "nombre", "Ya está"], ["begin_repeat", "personas", "Otra"], ["end_repeat", "", ""]], [["sexo", "h", "Hombre"], ["sexo", "m", "Mujer"], ["sexo", "o", "Otro"]]);
    insertarListadoPersonas(wb, 3);
    const f = filas(wb);
    expect(f[3]!.name).toBe("personas_2");
    expect(f[4]!.name).toBe("nombre_2");
    expect(f[5]!.type).toBe("select_one sexo_2");
    expect(f[5]!.label).toBe("Sexo de ${nombre_2}");
    expect(wb.choices.rows.filter((r) => r[0] === "sexo")).toHaveLength(3);
    expect(wb.choices.rows.filter((r) => r[0] === "sexo_2").map((r) => r[1])).toEqual(["1", "2"]);
  });
  test("reusa una lista sexo con 1 y 2", () => {
    const wb = libro(undefined, [["sexo", "1", "Hombre"], ["sexo", "2", "Mujer"]]);
    insertarListadoPersonas(wb, 1);
    expect(wb.choices.rows).toHaveLength(2);
    expect(getCell(wb.survey, 3, "type")).toBe("select_one sexo");
  });
});

describe("insertarPorPersona", () => {
  test("sin listado antes, avisa y no toca nada", () => {
    const wb = libro();
    const r = insertarPorPersona(wb, 1);
    expect("error" in r).toBe(true);
    expect(wb.survey.rows).toHaveLength(1);
  });
  test("recorre el último listado y trae el nombre de cada vuelta", () => {
    const wb = libro();
    insertarListadoPersonas(wb, 1);
    const fin = wb.survey.rows.length;
    expect(listadoAnterior(wb, fin)).toEqual({ listado: "personas", nombre: "nombre", edad: "edad" });
    const r = insertarPorPersona(wb, fin);
    expect(r).toEqual({ rowIndex: fin });
    const f = filas(wb).slice(fin);
    expect(f[0]).toMatchObject({ type: "begin_repeat", name: "por_personas", repeat_count: "count(${personas})", label: "Preguntas por persona" });
    expect(f[1]).toMatchObject({ type: "calculate", name: "por_personas_nombre", calculation: "indexed-repeat(${nombre}, ${personas}, position(..))" });
    expect(f[2]).toMatchObject({ type: "note", label: "Ahora le preguntaré por ${por_personas_nombre}." });
    // La edad viaja a cada vuelta para condicionar "solo adultos" sin escribir indexed-repeat.
    expect(f[3]).toMatchObject({ type: "calculate", name: "por_personas_edad", calculation: "indexed-repeat(${edad}, ${personas}, position(..))" });
    expect(f[4]!.type).toBe("end_repeat");
  });
  test("un listado anidado en una sección también cuenta", () => {
    const wb = libro([["begin_group", "g", "G"], ["begin_repeat", "miembros", "M"], ["integer", "edad", "Edad"], ["text", "nom", "Nombre"], ["end_repeat", "", ""], ["end_group", "", ""]]);
    expect(listadoAnterior(wb, 6)).toEqual({ listado: "miembros", nombre: "nom", edad: "edad" });
    expect(listadoAnterior(wb, 4)).toBeNull();
  });
});

describe("insertarCascada", () => {
  const datos = {
    territorio: [
      { ubigeo: "150101", departamento: "Lima", provincia: "Lima", distrito: "Lima" },
      { ubigeo: "150102", departamento: "Lima", provincia: "Lima", distrito: "Ancón" },
      { ubigeo: "040101", departamento: "Arequipa", provincia: "Arequipa", distrito: "Arequipa" },
    ],
    paises: [],
  } as unknown as Parameters<typeof insertarCascada>[3];
  test("departamento, provincia y distrito con su filtro, en el lugar elegido", () => {
    const wb = libro([["text", "q0", "Antes"], ["text", "q1", "Después"]]);
    const r = insertarCascada(wb, 1, "cascada_territorio", datos);
    expect(r).not.toBeNull();
    const f = filas(r!.libro);
    expect(f.map((x) => x.name)).toEqual(["q0", "departamento", "provincia", "distrito", "q1"]);
    expect(f[1]!.label).toBe("Departamento");
    expect(f[2]!.choice_filter).toBe("departamento = ${departamento}");
    expect(f[3]!.choice_filter).toBe("provincia = ${provincia}");
    expect(wb.survey.rows).toHaveLength(2);
    // Queda elegida la última pregunta de la cascada: lo siguiente va después de Distrito.
    expect(r!.rowIndex).toBe(3);
  });
});

describe("menú Añadir pieza", () => {
  test("los bloques van primero, en su familia, con el sello de su tipo", () => {
    const items = itemsInsertar(() => {});
    expect(items.slice(0, BLOQUES.length).map((i) => i.key)).toEqual(BLOQUES.map((b) => `bloque:${b.id}`));
    expect(familiaDeAlta("bloque:listado_personas")).toBe("bloques");
    expect(baseDeClave("bloque:cascada_territorio")).toBe("select_one");
    expect(baseDeClave("bloque:por_persona")).toBe("begin_repeat");
  });
});
