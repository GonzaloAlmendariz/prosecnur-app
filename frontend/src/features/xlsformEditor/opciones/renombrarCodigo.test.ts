import { expect, test } from "vitest";
import type { XlsformEditorWorkbook } from "../types";
import { getCell } from "../parsing/sheetUtils";
import { reescribirCodigo, renombrarCodigoEnCitas } from "./renombrarCodigo";

function libro(): XlsformEditorWorkbook {
  return {
    survey: {
      name: "survey",
      columns: ["type", "name", "label", "relevant", "constraint", "choice_filter"],
      rows: [
        ["select_one si_no", "consent", "¿Acepta?", "", "", ""],
        ["select_multiple servicios", "serv", "Servicios", "${consent} = 1", "not(selected(${serv}, 'agua') and selected(${serv}, 'ninguno'))", ""],
        ["integer", "edad", "Edad", "${consent}='1' and selected(${serv}, \"agua\")", "", ""],
        ["select_one si_no", "otra", "Otra", "${otra} = 1", "", ""],
        ["select_one depto", "dep", "Departamento", "", "", ""],
        ["select_one prov", "prov", "Provincia", "", "", "depto = ${dep}"],
      ],
    },
    choices: {
      name: "choices",
      columns: ["list_name", "name", "label", "depto"],
      rows: [
        ["si_no", "1", "Sí", ""],
        ["si_no", "2", "No", ""],
        ["servicios", "agua", "Agua", ""],
        ["servicios", "ninguno", "Ninguno", ""],
        ["depto", "01", "Amazonas", ""],
        ["prov", "0101", "Chachapoyas", "01"],
        ["prov", "0102", "Bagua", "01"],
      ],
    },
    settings: { name: "settings", columns: ["form_title"], rows: [["F"]] },
  };
}

test("un número sin comillas sigue sin comillas si el código nuevo es número, y se cita si no lo es", () => {
  const vars = new Set(["consent"]);
  expect(reescribirCodigo("${consent} = 1", vars, "1", "3")).toBe("${consent} = 3");
  expect(reescribirCodigo("${consent} = 1", vars, "1", "si")).toBe("${consent} = 'si'");
  expect(reescribirCodigo("${consent}='1'", vars, "1", "si")).toBe("${consent}='si'");
  expect(reescribirCodigo("${consent} != 1", vars, "1", "si")).toBe("${consent} != 'si'");
  // Otra variable o un código que solo empieza igual no se tocan.
  expect(reescribirCodigo("${otra} = 1 and ${consent} = 10", vars, "1", "si")).toBe("${otra} = 1 and ${consent} = 10");
});

test("al cambiar el código de una opción se reescriben las condiciones de las preguntas que usan esa lista", () => {
  const draft = libro();
  const n = renombrarCodigoEnCitas(draft, "si_no", "1", "si", 0);
  expect(getCell(draft.survey, 1, "relevant")).toBe("${consent} = 'si'");
  expect(getCell(draft.survey, 2, "relevant")).toBe("${consent}='si' and selected(${serv}, \"agua\")");
  expect(getCell(draft.survey, 3, "relevant")).toBe("${otra} = 'si'");
  expect(n).toBe(3);
});

test("selected() de una selección múltiple sigue al código nuevo", () => {
  const draft = libro();
  renombrarCodigoEnCitas(draft, "servicios", "agua", "agua_red", 2);
  expect(getCell(draft.survey, 1, "constraint")).toBe("not(selected(${serv}, 'agua_red') and selected(${serv}, 'ninguno'))");
  expect(getCell(draft.survey, 2, "relevant")).toBe("${consent}='1' and selected(${serv}, \"agua_red\")");
});

test("en una cascada, la lista hija guarda el código nuevo de la madre", () => {
  const draft = libro();
  const n = renombrarCodigoEnCitas(draft, "depto", "01", "AMA", 4);
  expect(getCell(draft.choices, 5, "depto")).toBe("AMA");
  expect(getCell(draft.choices, 6, "depto")).toBe("AMA");
  expect(n).toBe(2);
});

test("si otra opción de la lista conserva el código viejo, no se toca nada", () => {
  const draft = libro();
  draft.choices.rows.push(["si_no", "1", "Sí (repetida)", ""]);
  expect(renombrarCodigoEnCitas(draft, "si_no", "1", "si", 0)).toBe(0);
  expect(getCell(draft.survey, 1, "relevant")).toBe("${consent} = 1");
});

test("si el código nuevo ya es de otra opción (un intercambio de 1 y 2), las condiciones no se juntan en una", () => {
  const draft = libro();
  draft.survey.rows.push(["text", "nota_no", "Por qué no", "${consent} = 2", "", ""]);
  expect(renombrarCodigoEnCitas(draft, "si_no", "1", "2", 0)).toBe(0);
  expect(getCell(draft.survey, 1, "relevant")).toBe("${consent} = 1");
  expect(getCell(draft.survey, 6, "relevant")).toBe("${consent} = 2");
});
