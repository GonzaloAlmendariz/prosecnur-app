// Recorrido visual del 2026-12-08 sobre el formulario de hogar (hallazgos 15, 16 y 17). Mata:
//   15: "Comparación numérica" que ofrece tamano_hogar (un if() que da 'pequeno', 'mediano' o 'grande') como respuesta
//       numérica, y su frase con relleno "…" y punto pegado;
//   16: "Marcadas en otra pregunta" y "Sin las ya marcadas" elegibles en el paso 2 cuando no hay con qué armarlas;
//   17: apagar "Siempre" en una opción proponía la primera pregunta del formulario con su primera respuesta elegida.
import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { condicionPorDefecto, formasNoDisponibles, preguntasElegibles, resultadoDeTexto, type PreguntaHabilitadora } from "./candidatasFiltro";
import { intentoCompleto } from "./escrituraFiltros";
import { fraseComparacion } from "./fraseComparacion";

const COLS = ["type", "name", "label", "calculation"];
function libro(): XlsformEditorWorkbook {
  return {
    survey: {
      columns: COLS,
      rows: [
        ["select_one departamento", "departamento", "Departamento", ""],
        ["integer", "n_miembros", "¿Cuántas personas viven en este hogar?", ""],
        ["calculate", "tamano_hogar", "", "if(${n_miembros} < 3, 'pequeno', if(${n_miembros} < 6, 'mediano', 'grande'))"],
        ["calculate", "jefe_trabaja", "", "if(${departamento} = '01', 1, 0)"],
        ["select_one material", "material", "Material de las paredes", ""],
        ["select_multiple servicios", "servicios", "¿Con qué servicios cuenta la vivienda?", ""],
      ],
    },
    choices: { columns: ["list_name", "name", "label"], rows: [] },
    settings: { columns: [], rows: [] },
  } as unknown as XlsformEditorWorkbook;
}

describe("hallazgo 15: comparación numérica", () => {
  it("un if() que da textos no es una respuesta numérica; uno que compara textos y da números sí", () => {
    const { numericasDe } = preguntasElegibles(parseBuilderStructure(libro().survey));
    expect(numericasDe("servicios").map((c) => c.name)).toEqual(["n_miembros", "jefe_trabaja"]);
  });

  it("lee las ramas del if, anidadas, sin confundirse con la condición", () => {
    expect(resultadoDeTexto("if(${n} < 3, 'pequeno', 'grande')")).toBe(true);
    expect(resultadoDeTexto("if(${a} = 'si', 1, if(${b} = 'no', 2, 'otro'))")).toBe(true);
    expect(resultadoDeTexto("if(${a} = 'si', 1, 0)")).toBe(false);
    expect(resultadoDeTexto("if(${a}, 1, 0) + if(${b}, 'x', 'y')")).toBe(false);
  });

  it("la frase dice lo elegido con el título de la pregunta, o qué falta, sin puntos suspensivos", () => {
    expect(fraseComparacion({ columna: "edad_min", operador: "es menor o igual que", pregunta: "Edad" }))
      .toBe("Muestra las opciones cuyo edad_min es menor o igual que la respuesta a Edad.");
    expect(fraseComparacion({ columna: "edad_min", operador: "es menor que", pregunta: "¿Cuántos años tiene?" }))
      .toBe("Muestra las opciones cuyo edad_min es menor que la respuesta a ¿Cuántos años tiene?");
    const falta = fraseComparacion({ columna: "", operador: "es mayor que", pregunta: "" });
    expect(falta).toBe("Falta elegir el número de cada opción y la respuesta numérica.");
    expect(falta).not.toContain("…");
  });
});

describe("hallazgo 16: formas que no se pueden armar", () => {
  it("sin preguntas previas con la misma lista, Marcadas y Sin las ya marcadas quedan fuera con su motivo", () => {
    const { candidatasDe, numericasDe } = preguntasElegibles(parseBuilderStructure(libro().survey));
    const fuera = formasNoDisponibles({ candidatas: candidatasDe("servicios"), numericas: numericasDe("servicios"), lista: "servicios" });
    expect(fuera.marcado).toBe("No hay preguntas antes de esta con la lista servicios.");
    expect(fuera.noMarcado).toBe(fuera.marcado);
    expect(fuera.cascada).toBeUndefined();
    expect(fuera.comparacion).toBeUndefined();
  });

  it("sin ninguna pregunta previa, todo lo que depende de otra respuesta queda fuera; la forma actual nunca", () => {
    const fuera = formasNoDisponibles({ candidatas: [], numericas: [], lista: "departamento" }, "cascada");
    expect(Object.keys(fuera).sort()).toEqual(["comparacion", "empieza", "marcado", "noMarcado", "opcion"]);
    expect(fuera.empieza).toBe("No hay preguntas de selección antes de esta.");
  });
});

describe("hallazgo 17: condición por defecto de una opción", () => {
  const preguntas: PreguntaHabilitadora[] = [
    { name: "departamento", titulo: "Departamento", respuestas: [{ codigo: "01", etiqueta: "Amazonas" }] },
    { name: "material", titulo: "Material", respuestas: [{ codigo: "1", etiqueta: "Ladrillo" }] },
  ];

  it("propone la pregunta más cercana antes de la filtrada, sin respuesta elegida", () => {
    expect(condicionPorDefecto({}, preguntas)).toEqual({ pregunta: "material", valores: [] });
  });

  it("si otras opciones ya dependen de una pregunta, propone esa", () => {
    expect(condicionPorDefecto({ "1": { pregunta: "departamento", valores: ["01"] } }, preguntas)?.pregunta).toBe("departamento");
  });

  it("la zona que escribe al instante preelige la primera respuesta", () => {
    expect(condicionPorDefecto({}, preguntas, { preelegir: true })).toEqual({ pregunta: "material", valores: ["1"] });
  });

  it("una opción con pregunta y sin respuesta no deja crear el filtro", () => {
    expect(intentoCompleto({ forma: "opcion", asignaciones: { "1": { pregunta: "material", valores: ["1"] }, "2": { pregunta: "material", valores: [] } } })).toBe(false);
  });
});
