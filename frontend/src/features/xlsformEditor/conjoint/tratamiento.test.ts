// Tratamiento y control con grupos libres (diseño aprobado por Gonzalo, 2026-12-02).
import { describe, expect, it } from "vitest";
import { buildXlsformIndex } from "../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../types";
import { evaluarCalculo } from "../logic/probarCalculo";
import {
  generarTratamiento,
  insertarTratamiento,
  leerTratamientos,
  quitarTratamiento,
  reemplazarTratamiento,
  validarTratamiento,
  type DisenoTratamiento,
} from "./modeloTratamiento";

const base = (): XlsformEditorWorkbook => ({
  survey: {
    columns: ["type", "name", "label", "relevant", "calculation"],
    rows: [
      ["integer", "edad", "Edad", "", ""],
      ["integer", "p5", "P5", "${edad} >= 18", ""],
      ["text", "p6", "P6", "", ""],
    ],
  },
  choices: { columns: ["list_name", "name", "label"], rows: [] },
  settings: { columns: ["form_title"], rows: [["Demo"]] },
});

const diseno: DisenoTratamiento = {
  prefijo: "tc",
  grupos: [
    { nombre: "Control", contenido: { tipo: "nada" } },
    { nombre: "Tratamiento A", contenido: { tipo: "nota", texto: "Muchas personas dicen que…" } },
    { nombre: "Tratamiento B", contenido: { tipo: "preguntas", nombres: ["p5", "p6"] } },
  ],
};

const nombres = (wb: XlsformEditorWorkbook) => wb.survey.rows.map((r) => r[1]);
const relevant = (wb: XlsformEditorWorkbook, n: string) => wb.survey.rows.find((r) => r[1] === n)![wb.survey.columns.indexOf("relevant")];

describe("tratamiento y control", () => {
  it("escribe el sorteo, el grupo con su lista, la nota y la condición de las preguntas existentes", () => {
    const wb = base();
    const r = insertarTratamiento(wb, buildXlsformIndex(wb).structure, { despuesDeFila: 0, seccionFila: null }, diseno);
    expect(r.ok).toBe(true);
    expect(nombres(wb)).toEqual(["edad", "tc_r", "tc_grupo", "tc_g2", "p5", "p6"]);
    expect(relevant(wb, "tc_g2")).toBe("${tc_grupo} = '2'");
    expect(relevant(wb, "p5")).toBe("${edad} >= 18 and ${tc_grupo} = '3'");
    expect(relevant(wb, "p6")).toBe("${tc_grupo} = '3'");
    expect(wb.choices.rows).toEqual([["tc_grupos", "1", "Control"], ["tc_grupos", "2", "Tratamiento A"], ["tc_grupos", "3", "Tratamiento B"]]);
  });

  it("el sorteo da cada grupo según su peso", () => {
    const f = generarTratamiento({ ...diseno, grupos: diseno.grupos.map((g, i) => ({ ...g, peso: [0.5, 0.25, 0.25][i] })) }).survey[1]!.calculation!;
    const valor = (r: number) => { const x = evaluarCalculo(f, { tc_r: r }); return "valor" in x ? x.valor : null; };
    expect([valor(0.4), valor(0.6), valor(0.9)]).toEqual(["1", "2", "3"]);
  });

  it("lee de vuelta el diseño, también con pesos", () => {
    const wb = base();
    const conPesos = { ...diseno, grupos: diseno.grupos.map((g, i) => ({ ...g, peso: [0.5, 0.25, 0.25][i] })) };
    insertarTratamiento(wb, buildXlsformIndex(wb).structure, { despuesDeFila: 0, seccionFila: null }, conPesos);
    const [l] = leerTratamientos(wb);
    expect(l!.diseno).toEqual(conPesos);
    expect(l!.filas.map((i) => wb.survey.rows[i]![1])).toEqual(["tc_r", "tc_grupo", "tc_g2"]);
  });

  it("reemplazar y quitar dejan las preguntas como estaban", () => {
    const wb = base();
    insertarTratamiento(wb, buildXlsformIndex(wb).structure, { despuesDeFila: 0, seccionFila: null }, diseno);
    const solo = { ...diseno, grupos: [diseno.grupos[0]!, { nombre: "B", contenido: { tipo: "preguntas" as const, nombres: ["p6"] } }] };
    expect(reemplazarTratamiento(wb, leerTratamientos(wb)[0]!, solo).ok).toBe(true);
    expect(relevant(wb, "p5")).toBe("${edad} >= 18");
    expect(relevant(wb, "p6")).toBe("${tc_grupo} = '2'");
    expect(quitarTratamiento(wb, leerTratamientos(wb)[0]!).ok).toBe(true);
    expect(nombres(wb)).toEqual(["edad", "p5", "p6"]);
    expect(relevant(wb, "p6")).toBe("");
    expect(wb.choices.rows).toEqual([]);
  });

  it("valida el diseño", () => {
    expect(validarTratamiento({ prefijo: "tc", grupos: [diseno.grupos[0]!] })).toContain("Hacen falta al menos dos grupos.");
    expect(validarTratamiento({ prefijo: "tc", grupos: [diseno.grupos[2]!, { ...diseno.grupos[2]!, nombre: "C" }] })).toContain('La pregunta "p5" está en dos grupos.');
    expect(validarTratamiento({ prefijo: "tc", grupos: [{ nombre: "A", peso: 0.5, contenido: { tipo: "nada" } }, { nombre: "B", peso: 0.6, contenido: { tipo: "nota", texto: "x" } }] })[0]).toMatch(/sumar 100 %/);
  });
});
