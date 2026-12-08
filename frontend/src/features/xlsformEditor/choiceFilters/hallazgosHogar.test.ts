// Hallazgos de la práctica con un formulario de hogar (app 0.11.3, 2026-12-08). Mata:
//   H3: un filtro "Por opción" que inventa columnas filter_* en choices y nace con todas las opciones en "Siempre",
//       sin depender de ninguna respuesta (choice_filter = name = '1' or name = '2' or …);
//   H7: "Por inicio del código", que escribe el propio editor, leído como "Sin vista previa";
//   H10: "Marcadas en otra pregunta" y "Sin las ya marcadas" que ofrecen preguntas con otra lista;
//   H11: "Comparación numérica" que propone una columna "minimo" que la lista no tiene y ofrece cálculos de texto.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { candidatasDeLaLista, columnasNumericasDeLista, preguntasElegibles } from "./candidatasFiltro";
import { escribirIntento, intentoCompleto } from "./escrituraFiltros";
import { intentoInicial } from "./IntencionFiltro";
import { analizarFiltro, nombreDeTipo, opcionesVisibles } from "./modeloFiltros";
import { aplicarPorOpcion, asignacionesPorOpcion, leerPorOpcion } from "./porOpcion";

const COLS = ["type", "name", "label", "calculation", "choice_filter"];
function libro(): XlsformEditorWorkbook {
  return {
    survey: {
      columns: COLS,
      rows: [
        ["text", "nombre", "Nombre", "", ""],
        ["text", "apellido", "Apellido", "", ""],
        ["calculate", "nombre_completo", "", "concat(${nombre}, ' ', ${apellido})", ""],
        ["begin_repeat", "miembros", "Miembros del hogar", "", ""],
        ["integer", "edad", "Edad", "", ""],
        ["calculate", "edad_meses", "", "${edad} * 12", ""],
        ["select_one parentesco", "parentesco", "Parentesco", "", ""],
        ["select_one si_no", "trabaja", "¿Trabaja?", "", ""],
        ["select_one si_no", "estudia", "¿Estudia?", "", ""],
        ["select_multiple parentesco", "convive", "¿Con quiénes vive?", "", ""],
        ["select_one actividad", "actividad", "¿Cuál es su actividad principal?", "", ""],
        ["select_one parentesco", "jefe", "¿Quién es el jefe?", "", ""],
        ["select_one dep", "dep", "Departamento", "", ""],
        ["select_one prov", "prov", "Provincia", "", ""],
        ["select_one programa", "programa", "Programa", "", ""],
        ["end_repeat", "", "", "", ""],
      ],
    },
    choices: {
      columns: ["list_name", "name", "label", "orden"],
      rows: [
        ["si_no", "1", "Sí", ""], ["si_no", "2", "No", ""],
        ["actividad", "1", "Ninguna", ""], ["actividad", "2", "Trabajo", ""], ["actividad", "3", "Estudio", ""],
        ["parentesco", "1", "Jefe", "1"], ["parentesco", "2", "Cónyuge", "2"], ["parentesco", "3", "Hijo", "3"],
        ["dep", "04", "Arequipa", ""], ["dep", "15", "Lima", ""],
        ["prov", "0401", "Arequipa", ""], ["prov", "0402", "Camaná", ""], ["prov", "1501", "Lima", ""],
        ["programa", "a", "Jóvenes", "texto"], ["programa", "b", "Adultos", ""],
      ],
    },
    settings: { columns: [], rows: [] },
  };
}
const fila = (wb: XlsformEditorWorkbook, n: string) => wb.survey.rows.findIndex((r) => r[1] === n);
const filtro = (wb: XlsformEditorWorkbook, n: string) => wb.survey.rows[fila(wb, n)]![4];
const analisis = (wb: XlsformEditorWorkbook, n: string) => analizarFiltro({ structure: parseBuilderStructure(wb.survey), choices: wb.choices }, fila(wb, n))!;

describe("H3: por opción, cada opción con su condición y sin columnas inventadas", () => {
  const crear = () => escribirIntento(libro(), fila(libro(), "actividad"), "actividad", {
    forma: "opcion",
    asignaciones: { "2": { pregunta: "trabaja", valores: ["1"] }, "3": { pregunta: "estudia", valores: ["1"] } },
  });

  it("escribe una choice_filter que depende de las respuestas y no toca choices", () => {
    const wb = crear();
    expect(filtro(wb, "actividad")).toBe("name = '1' or (name = '2' and ${trabaja} = '1') or (name = '3' and ${estudia} = '1')");
    expect(wb.choices.columns).toEqual(["list_name", "name", "label", "orden"]);
  });

  it("el filtro escrito se relee como Por opción, con su condición por opción y su vista previa", () => {
    const wb = crear();
    const a = analisis(wb, "actividad");
    expect(a.tipo).toBe("opcion");
    expect(nombreDeTipo(a)).toBe("Por opción");
    expect(a.estado.clase).toBe("ok");
    expect(opcionesVisibles(a, wb.choices, { trabaja: "1", estudia: "2" })).toEqual(["1", "2"]);
    expect(opcionesVisibles(a, wb.choices, { trabaja: "2", estudia: "1" })).toEqual(["1", "3"]);
    expect(asignacionesPorOpcion(wb.choices, "actividad", a.porOpcion!)).toEqual({
      "1": { pregunta: "", valores: [] },
      "2": { pregunta: "trabaja", valores: ["1"] },
      "3": { pregunta: "estudia", valores: ["1"] },
    });
    // Y vuelve a escribir lo mismo.
    const otra = aplicarPorOpcion(wb, a.fila, "actividad", asignacionesPorOpcion(wb.choices, "actividad", a.porOpcion!), a.porOpcion);
    expect(filtro(otra, "actividad")).toBe(filtro(wb, "actividad"));
  });

  it("una sola pregunta basta, varias respuestas se juntan y una pregunta múltiple usa selected", () => {
    const wb = aplicarPorOpcion(libro(), fila(libro(), "actividad"), "actividad", {
      "2": { pregunta: "trabaja", valores: ["1", "2"] },
      "3": { pregunta: "convive", valores: ["2"] },
      "1": { pregunta: "", valores: [], oculta: true },
    }, null);
    expect(filtro(wb, "actividad")).toBe("(name = '2' and (${trabaja} = '1' or ${trabaja} = '2')) or (name = '3' and selected(${convive}, '2'))");
    const lectura = leerPorOpcion(filtro(wb, "actividad"))!;
    expect(asignacionesPorOpcion(wb.choices, "actividad", lectura)).toEqual({
      "1": { pregunta: "", valores: [], oculta: true },
      "2": { pregunta: "trabaja", valores: ["1", "2"] },
      "3": { pregunta: "convive", valores: ["2"] },
    });
    const solo = aplicarPorOpcion(libro(), fila(libro(), "actividad"), "actividad", { "2": { pregunta: "trabaja", valores: ["1"] } }, null);
    expect(analisis(solo, "actividad").tipo).toBe("opcion");
  });

  it("sin ninguna condición no está completo", () => {
    expect(intentoCompleto({ forma: "opcion", asignaciones: {} })).toBe(false);
    expect(intentoCompleto({ forma: "opcion", asignaciones: { "2": { pregunta: "trabaja", valores: [] } } })).toBe(false);
    expect(intentoCompleto({ forma: "opcion", asignaciones: { "2": { pregunta: "trabaja", valores: ["1"] } } })).toBe(true);
  });

  it("al editar un filtro ya escrito arranca con sus condiciones", () => {
    const wb = crear();
    const a = analisis(wb, "actividad");
    const i = intentoInicial("opcion", a, "actividad", wb.choices, "actividad");
    expect(i).toEqual({ forma: "opcion", asignaciones: asignacionesPorOpcion(wb.choices, "actividad", a.porOpcion!) });
  });
});

describe("H7: por inicio del código se lee y se previsualiza", () => {
  it("lo que escribe el editor queda sin problemas y con vista previa", () => {
    const wb = escribirIntento(libro(), fila(libro(), "prov"), "prov", { forma: "empieza", madre: "dep" });
    const a = analisis(wb, "prov");
    expect(nombreDeTipo(a)).toBe("Por inicio del código");
    expect(a.evaluable).toBe(true);
    expect(a.estado.clase).toBe("ok");
    expect(opcionesVisibles(a, wb.choices, { dep: "04" })).toEqual(["0401", "0402"]);
    expect(opcionesVisibles(a, wb.choices, { dep: "15" })).toEqual(["1501"]);
  });
});

describe("H10: marcadas en otra pregunta solo ofrece preguntas con la misma lista", () => {
  it("filtra las candidatas por lista", () => {
    const wb = libro();
    const { candidatasDe } = preguntasElegibles(parseBuilderStructure(wb.survey));
    const todas = candidatasDe("jefe");
    expect(todas.map((c) => c.name)).toEqual(["parentesco", "trabaja", "estudia", "convive", "actividad"]);
    expect(candidatasDeLaLista(todas, "parentesco").map((c) => c.name)).toEqual(["parentesco", "convive"]);
  });
});

describe("H11: comparación numérica", () => {
  it("solo ofrece preguntas y cálculos numéricos", () => {
    const { numericasDe } = preguntasElegibles(parseBuilderStructure(libro().survey));
    expect(numericasDe("programa").map((c) => c.name)).toEqual(["edad", "edad_meses"]);
  });

  it("propone una columna que la lista tiene con números, o ninguna", () => {
    const wb = libro();
    expect(columnasNumericasDeLista(wb.choices, "parentesco")).toEqual(["orden"]);
    expect(columnasNumericasDeLista(wb.choices, "programa")).toEqual([]);
    expect(intentoInicial("comparacion", null, "jefe", wb.choices, "parentesco")).toMatchObject({ columna: "orden" });
    const sin = intentoInicial("comparacion", null, "programa", wb.choices, "programa");
    expect(sin).toMatchObject({ columna: "" });
    expect(intentoCompleto(sin)).toBe(false);
  });
});
