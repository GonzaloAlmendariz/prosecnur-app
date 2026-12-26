import { describe, expect, it } from "vitest";
import type { XlsformEditorWorkbook } from "../../../api/multiIntegrado";
import { buildXlsformIndex } from "../parsing/buildIndex";
import { contarPreguntas } from "../shell/editorMetrics";
import { resumenDeCambios } from "./VersionNuevaDialog";
import { actualizarCon, compararVersiones, esOtraVersion } from "./compararVersiones";

const libro = (survey: string[][], choices: string[][] = [], id = "opinion", extra: { cs?: string[] } = {}): XlsformEditorWorkbook => ({
  survey: { name: "survey", columns: ["type", "name", "label", "relevant", ...(extra.cs ?? [])], rows: survey },
  choices: { name: "choices", columns: ["list_name", "name", "label"], rows: choices },
  settings: { name: "settings", columns: ["form_title", "form_id"], rows: [["Encuesta", id]] },
} as unknown as XlsformEditorWorkbook);

const base = libro([
  ["integer", "edad", "Edad", ""], ["select_one d", "distrito", "Distrito", ""],
  ["text", "motivo", "Motivo", "${edad} > 20"], ["text", "final", "Comentario final", ""],
], [["d", "1", "Lima"], ["d", "2", "Comas"]]);

describe("versión nueva de un cuestionario", () => {
  it("lista lo agregado, lo eliminado y lo cambiado", () => {
    const nueva = libro([
      ["integer", "edad", "Edad cumplida", ""], ["text", "nivel", "Nivel educativo", ""], ["select_one d", "distrito_res", "Distrito", ""],
      ["text", "motivo", "Motivo", ""],
    ], [["d", "1", "Lima"], ["d", "9", "Breña"]]);
    const r = compararVersiones(base, nueva);
    expect(r.cambios.map((c) => [c.clase, c.codigo, c.detalle])).toEqual([
      ["Texto", "edad", '"Edad" pasa a "Edad cumplida"'],
      ["Agregada", "nivel", 'Después de "Edad cumplida"'],
      ["Código", "distrito_res", "distrito pasa a distrito_res"],
      ["Opciones", "distrito_res", "Se agrega Breña (9). Se elimina Comas (2)."],
      ["Condición", "motivo", "Ahora aparece siempre"],
      ["Eliminada", "final", ""],
    ]);
    expect([r.preguntas, r.otras, r.total]).toEqual([5, 0, 4]);
  });

  it("cuenta las preguntas como la barra del editor, sin notas ni cálculos", () => {
    const con = (nota: string, edad: string) => libro([
      ["start", "start", "", ""], ["note", "intro", nota, ""], ["integer", "edad", edad, ""], ["calculate", "doble", "", ""], ["text", "motivo", "Motivo", ""],
    ]);
    const nueva = con("Bienvenida", "Edad cumplida");
    const r = compararVersiones(con("Hola", "Edad"), nueva);
    expect(r).toMatchObject({ preguntas: 1, otras: 1, total: contarPreguntas(buildXlsformIndex(nueva).structure.outline) });
    expect(r.total).toBe(2);
    expect(resumenDeCambios(r)).toBe("Cambian 1 pregunta y 1 fila que no es pregunta. La versión nueva tiene 2 preguntas");
    expect(resumenDeCambios({ preguntas: 0, otras: 0, total: 31 })).toBe("Cambian los ajustes. La versión nueva tiene 31 preguntas");
  });

  it("un cambio de orden en las opciones es un cambio", () => {
    const opciones = (choices: string[][]) => libro([["select_one d", "distrito", "Distrito", ""]], choices);
    const antes = opciones([["d", "1", "Lima"], ["d", "2", "Comas"]]);
    expect(compararVersiones(antes, opciones([["d", "2", "Comas"], ["d", "1", "Lima"]])).cambios.map((c) => [c.clase, c.detalle])).toEqual([["Opciones", "Cambia el orden."]]);
    expect(compararVersiones(antes, opciones([["d", "9", "Breña"], ["d", "1", "Lima"], ["d", "2", "Comas"]])).cambios[0]!.detalle).toBe("Se agrega Breña (9).");
  });

  it("reconoce otra versión por su identificador o por la mayoría de sus códigos", () => {
    expect(esOtraVersion(base, base)).toEqual({ mismoId: true, parecido: 1 });
    expect(esOtraVersion(base, libro(base.survey.rows.slice(0, 3), [], "otro"))).toMatchObject({ mismoId: false });
    expect(esOtraVersion(base, libro([["text", "a", "A", ""], ["text", "b", "B", ""]]))).toBeNull();
    expect(esOtraVersion(base, libro([["text", "edad", "A", ""], ["text", "b", "B", ""], ["text", "c", "B", ""]], [], "otro"))).toBeNull();
  });

  it("conserva la configuración impresa de las preguntas que siguen", () => {
    const actual = libro([["integer", "edad", "Edad", "", "2"], ["text", "final", "Fin", "", "3"]], [], "x", { cs: ["paper_columnas"] });
    const r = actualizarCon(actual, libro([["text", "nueva", "N", ""], ["integer", "edad", "Edad cumplida", ""]]));
    expect(r.survey.columns).toContain("paper_columnas");
    expect(r.survey.rows).toEqual([["text", "nueva", "N", "", ""], ["integer", "edad", "Edad cumplida", "", "2"]]);
    expect(actual.survey.rows).toHaveLength(2);
  });
});
