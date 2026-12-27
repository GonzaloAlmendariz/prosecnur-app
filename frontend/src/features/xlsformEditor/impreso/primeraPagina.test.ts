import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import type { BuilderNode, BuilderStructure } from "../types";
import { esEscala, partirEnLineas, primeraPagina, textoImpreso } from "./primeraPagina";
import { escalaSegunLayout, etiquetaDerivada } from "./primeraPagina";

function nodo(p: Partial<BuilderNode> & { base: string; listName?: string }): BuilderNode {
  return {
    rowIndex: 0, depth: 0, kind: "question", label: "", name: "", sectionId: "", required: false, relevant: "",
    constraint: "", calculation: "", choiceFilter: "", hint: "", appearance: "",
    ...p,
    typeInfo: { raw: p.base, base: p.base, listName: p.listName ?? "" },
  } as BuilderNode;
}

const workbook = {
  settings: { columns: ["form_title"], rows: [["Encuesta de protección 2026"]] },
  choices: {
    columns: ["list_name", "name", "label"],
    rows: [["sexo", "1", "Mujer"], ["sexo", "2", "Hombre"], ...Array.from({ length: 7 }, (_, i) => ["dep", String(i), `Departamento ${i}`])],
  },
} as unknown as XlsformEditorWorkbook;

describe('primera página real de "Así queda" (L36)', () => {
  it("omite los grupos de la plataforma con todo lo que cuelga de ellos, como el documento (D-L36-1)", () => {
    const structure = {
      outline: [
        nodo({ base: "begin_group", kind: "section", name: "survey_monkey_metadata", label: "Metadata SurveyMonkey", depth: 0 }),
        nodo({ base: "text", label: "respondent_id", depth: 1 }),
        nodo({ base: "text", label: "collector_id", depth: 1 }),
        nodo({ base: "begin_group", kind: "section", name: "grp_p1", label: "Datos", depth: 0 }),
        nodo({ base: "integer", label: "Edad", depth: 1 }),
      ],
    } as unknown as BuilderStructure;
    expect(primeraPagina(workbook, structure).preguntas.map((p) => [p.numero, p.texto])).toEqual([["1", "Edad"]]);
  });

  it("una sección sin título no lleva banda con su código, como en el PDF", () => {
    const structure = {
      outline: [
        // El índice rotula con el código la sección que no tiene título.
        nodo({ base: "begin_group", kind: "section", name: "rs_politica1", label: "rs_politica1", depth: 0 }),
        nodo({ base: "integer", label: "Edad", depth: 1 }),
      ],
    } as unknown as BuilderStructure;
    expect(primeraPagina(workbook, structure).preguntas[0]!.seccion).toBeUndefined();
  });

  it("lleva el título y las preguntas imprimibles con su número y sus opciones", () => {
    const structure = {
      outline: [
        nodo({ base: "start", kind: "question", label: "start" }),
        nodo({ base: "begin_group", kind: "section", label: "Datos" }),
        nodo({ base: "select_one", label: "¿Cuál es su **sexo**?", listName: "sexo" }),
        nodo({ base: "calculate", kind: "calculate", label: "edad_calc" }),
        nodo({ base: "note", kind: "note", label: "Lea en voz alta" }),
        nodo({ base: "select_multiple", label: "Departamentos visitados", listName: "dep", paperNumber: "P2" }),
        nodo({ base: "integer", label: "Edad" }),
        nodo({ base: "text", label: "Sólo digital", paperSkip: "yes" }),
      ],
    } as unknown as BuilderStructure;
    const pagina = primeraPagina(workbook, structure);
    expect(pagina.titulo).toBe("Encuesta de protección 2026");
    expect(pagina.preguntas.map((p) => [p.numero, p.texto, p.marca])).toEqual([
      ["1", "¿Cuál es su sexo?", "circulo"],
      ["", "Lea en voz alta", "linea"],
      ["P2", "Departamentos visitados", "cuadro"],
      ["3", "Edad", "linea"],
    ]);
    expect(pagina.preguntas[0]!.opciones).toEqual(["Mujer", "Hombre"]);
    expect(pagina.preguntas[0]!.codigos).toEqual(["1", "2"]);
    expect(pagina.preguntas[0]!.seccion).toBe("Datos");
    expect(pagina.preguntas[1]!.seccion).toBeUndefined();
    expect(pagina.preguntas[2]!.opciones).toHaveLength(7);
    expect(pagina.preguntas[2]!.restantes).toBe(0);
    // Con un máximo menor que la lista, el PDF imprime un recuadro para el código: la vista previa también.
    const corta = primeraPagina(workbook, structure, 6).preguntas[2]!;
    expect([corta.opciones.length, corta.restantes]).toEqual([0, 0]);
  });

  it("sin estructura no inventa preguntas", () => {
    expect(primeraPagina(workbook, null).preguntas).toEqual([]);
  });
});

describe("escalas Likert (pedido de Gonzalo, 2026-12-08)", () => {
  it("reconoce acuerdo y satisfacción, no una lista de lugares", () => {
    expect(esEscala(["Muy en desacuerdo", "En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo", "Muy de acuerdo"])).toBe(true);
    expect(esEscala(["Muy insatisfecho", "Insatisfecho", "Satisfecho", "Muy satisfecho", "No sabe"])).toBe(true);
    expect(esEscala(["Posta o centro de salud", "Hospital", "Clínica o consultorio privado"])).toBe(false);
    expect(esEscala(["Sí", "No"])).toBe(false);
  });
});

describe("partirEnLineas", () => {
  it('envuelve por palabras y recorta con "…" lo que no cabe', () => {
    expect(partirEnLineas("¿En qué distrito vive usted actualmente?", 20, 3)).toEqual(["¿En qué distrito", "vive usted", "actualmente?"]);
    const dos = partirEnLineas("uno dos tres cuatro cinco seis siete ocho", 10, 2);
    expect(dos).toHaveLength(2);
    expect(dos[1]!.endsWith("…")).toBe(true);
  });
});

describe("tablas markdown en el esquema (E8 editor-conjoint)", () => {
  it("una tabla de perfiles se resume por columnas y filas, sin barras ni referencias", () => {
    const t = textoImpreso("Elija:\n| | Perfil A | Perfil B |\n|---|---|---|\n| Edad | ${a} | ${b} |\n| Sexo | ${c} | ${d} |");
    expect(t).toBe("Elija: Tabla: Perfil A, Perfil B (2 filas)");
    expect(textoImpreso("**¿Edad?**")).toBe("¿Edad?");
  });

  it("una referencia ${x} sale como línea para escribir, igual que en el PDF", () => {
    expect(textoImpreso("¿Cuántos años tiene ${nombre_m}?")).toBe("¿Cuántos años tiene __________?");
  });
});

describe("decisiones del motor que la miniatura copia", () => {
  it("deriva el número del nombre de la variable como el motor", () => {
    expect(etiquetaDerivada("p1")).toBe("1");
    expect(etiquetaDerivada("P03_2")).toBe("3.2");
    expect(etiquetaDerivada("A5b")).toBe("A5b");
    expect(etiquetaDerivada("edad_m")).toBe("");
  });

  it("Disposición impresa decide la escala por pregunta", () => {
    const acuerdo = ["Muy en desacuerdo", "En desacuerdo", "De acuerdo", "Muy de acuerdo"];
    expect(escalaSegunLayout("", acuerdo)).toBe(true);
    expect(escalaSegunLayout("vertical", acuerdo)).toBe(false);
    expect(escalaSegunLayout("horizontal", ["Sí", "No"])).toBe(true);
    expect(escalaSegunLayout("", ["Uno", "Dos", "Tres"], "likert")).toBe(true);
    expect(escalaSegunLayout("vertical", ["Uno", "Dos", "Tres"], "likert")).toBe(false);
  });
});
