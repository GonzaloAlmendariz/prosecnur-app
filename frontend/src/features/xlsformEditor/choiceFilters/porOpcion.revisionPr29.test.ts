import { describe, expect, test } from "vitest";
import { aplicarPorOpcion, expresionDirecta, leerPorOpcion } from "./porOpcion";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";

// Revisión del PR 29: un código con apóstrofo ("d'agua") perdía el apóstrofo al escribir el filtro y dejaba de calzar.
describe("códigos con apóstrofo en Por opción", () => {
  const asignaciones = {
    "d'agua": { pregunta: "", valores: [] },
    rio: { pregunta: "fuente", valores: ["l'eau"] },
  };

  test("se escriben entre comillas dobles y se conservan", () => {
    const e = expresionDirecta(["d'agua", "rio"], asignaciones, () => false);
    expect(e).toBe(`name = "d'agua" or (name = 'rio' and \${fuente} = "l'eau")`);
  });

  test("se vuelven a leer con el mismo código y la misma respuesta", () => {
    const lectura = leerPorOpcion(expresionDirecta(["d'agua", "rio"], asignaciones, () => false));
    expect(lectura?.siempre).toEqual(["d'agua"]);
    expect(lectura?.directa?.rio).toEqual({ pregunta: "fuente", valores: ["l'eau"] });
  });
});

// Libro, ejemplo F08: un filtro con columnas (filter_trabaja, filter_estudia) que se queda con una sola pregunta se
// leía como cascada y la matriz perdía la otra. Pasa a la forma directa, que sigue siendo "por opción".
describe("forma con columnas que se queda con una pregunta", () => {
  const wb = {
    survey: { columns: ["type", "name", "label", "choice_filter"], rows: [
      ["select_one sino", "trabaja", "¿Trabaja?", ""],
      ["select_one sino", "estudia", "¿Estudia?", ""],
      ["select_multiple apoyo", "apoyo", "¿Apoyos?", "selected(filter_trabaja, ${trabaja}) or selected(filter_estudia, ${estudia}) or name = 'ninguno'"],
    ] },
    choices: { columns: ["list_name", "name", "label", "filter_trabaja", "filter_estudia"], rows: [
      ["sino", "1", "Sí", "", ""], ["sino", "2", "No", "", ""],
      ["apoyo", "horario", "Horario", "1", ""], ["apoyo", "beca", "Beca", "", "1"], ["apoyo", "ninguno", "Ninguno", "", ""],
    ] },
    settings: { columns: [], rows: [] },
  } as unknown as XlsformEditorWorkbook;

  test("pasar Beca a trabaja escribe la forma directa y vacía las columnas de la lista", () => {
    const previa = leerPorOpcion(wb.survey.rows[2]![3]!)!;
    const nuevo = aplicarPorOpcion(wb, 2, "apoyo", {
      horario: { pregunta: "trabaja", valores: ["1"] },
      beca: { pregunta: "trabaja", valores: ["1"] },
      ninguno: { pregunta: "", valores: [] },
    }, previa);
    const expr = nuevo.survey.rows[2]![3]!;
    expect(expr).toBe("(name = 'horario' and ${trabaja} = '1') or (name = 'beca' and ${trabaja} = '1') or name = 'ninguno'");
    expect(leerPorOpcion(expr)?.directa).toBeTruthy();
    expect(nuevo.choices.rows.filter((r) => r[0] === "apoyo").map((r) => r.slice(3).join(""))).toEqual(["", "", ""]);
  });

  test("con dos preguntas sigue en columnas", () => {
    const previa = leerPorOpcion(wb.survey.rows[2]![3]!)!;
    const nuevo = aplicarPorOpcion(wb, 2, "apoyo", {
      horario: { pregunta: "trabaja", valores: ["1", "2"] },
      beca: { pregunta: "estudia", valores: ["1"] },
      ninguno: { pregunta: "", valores: [] },
    }, previa);
    expect(nuevo.survey.rows[2]![3]).toContain("selected(filter_estudia, ${estudia})");
  });
});
