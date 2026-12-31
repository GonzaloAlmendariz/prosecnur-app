import { describe, expect, test } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../types";
import { escalaParecida, usarEscala } from "./escalaParecida";
import { preguntaSiguiente } from "./PreguntaDeLaLista";

describe("escalaParecida", () => {
  test("tres puntos de la escala de calidad ofrecen los cinco", () => {
    expect(escalaParecida(["Muy buena", "Buena", "Mala", ""])?.entrada.id).toBe("calidad");
  });
  test("no distingue género, tildes ni mayúsculas", () => {
    expect(escalaParecida(["MUY SATISFECHA", "satisfecha"])?.entrada.id).toBe("satisfaccion");
  });
  test.each([
    ["una sola opción escrita", ["Buena"]],
    ["una escala completa", ["Sí", "No"]],
    ["la escala sin punto medio, elegida a propósito", ["Totalmente en desacuerdo", "En desacuerdo", "De acuerdo", "Totalmente de acuerdo"]],
    ["una opción que la escala no trae", ["Excelente", "Buena", "Mala"]],
  ])("no ofrece nada con %s", (_caso, textos) => {
    expect(escalaParecida(textos)).toBeNull();
  });
});

test("usarEscala reemplaza en su lugar solo las opciones de esa lista", () => {
  const libro = {
    survey: { name: "survey", columns: ["type", "name"], rows: [] },
    choices: {
      name: "choices",
      columns: ["list_name", "name", "label::Español (es)"],
      rows: [["a", "1", "Uno"], ["trato", "1", "Buena"], ["trato", "2", "Mala"], ["z", "1", "Otro"]],
    },
    settings: { name: "settings", columns: [], rows: [] },
  } as unknown as XlsformEditorWorkbook;
  const filas = usarEscala(libro, "trato", escalaParecida(["Buena", "Mala"])!).choices.rows;
  expect(filas.map((f) => f.join("|"))).toEqual([
    "a|1|Uno", "trato|1|Muy mala", "trato|2|Mala", "trato|3|Regular", "trato|4|Buena", "trato|5|Muy buena", "z|1|Otro",
  ]);
});

test("la siguiente pregunta salta notas y secciones", () => {
  const s = parseBuilderStructure({
    name: "survey",
    columns: ["type", "name", "label"],
    rows: [["select_one a", "p1", "Uno"], ["note", "n1", "Nota"], ["begin_group", "s", "S"], ["text", "p2", "Dos"], ["end_group", "", ""]],
  });
  expect(preguntaSiguiente(s, "p1")?.name).toBe("p2");
  expect(preguntaSiguiente(s, "p2")).toBeNull();
});
