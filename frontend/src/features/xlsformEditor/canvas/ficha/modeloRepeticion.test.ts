// Mata: una repetición cuyo número de vueltas solo se puede escribir a mano en el Editor XLSForm, y una ficha que no
// lee de vuelta el repeat_count que ya trae el formulario (actividad de la capacitación, 2026-12-04).
import { describe, expect, it } from "vitest";
import { buildXlsformIndex } from "../../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../../types";
import { escribirCuenta, leerCuenta, preguntasParaCuenta } from "./modeloRepeticion";

describe("cuántas veces se repite", () => {
  it("lee las tres formas y conserva lo escrito a mano", () => {
    expect(leerCuenta("")).toEqual({ modo: "encuestador" });
    expect(leerCuenta(" 4 ")).toEqual({ modo: "fijo", n: 4 });
    expect(leerCuenta("${n_miembros}")).toEqual({ modo: "pregunta", pregunta: "n_miembros", conteo: false });
    expect(leerCuenta("count-selected(${servicios})")).toEqual({ modo: "pregunta", pregunta: "servicios", conteo: true });
    expect(leerCuenta("${a} + 1")).toEqual({ modo: "mano", raw: "${a} + 1" });
  });

  it("escribe repeat_count y vuelve a leer lo mismo", () => {
    for (const raw of ["", "4", "${n_miembros}", "count-selected(${servicios})", "${a} + 1"]) {
      expect(escribirCuenta(leerCuenta(raw))).toBe(raw);
    }
  });

  it("ofrece las preguntas anteriores que dan un número", () => {
    const wb: XlsformEditorWorkbook = {
      survey: {
        name: "survey",
        columns: ["type", "name", "label"],
        rows: [
          ["integer", "n_miembros", "¿Cuántas personas viven en el hogar?"],
          ["select_multiple servicios", "servicios", "Servicios"],
          ["text", "nombre_jefe", "Nombre"],
          ["begin_repeat", "miembros", "Miembros"],
          ["integer", "edad", "Edad"],
          ["end_repeat", "", ""],
        ],
      },
      choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [["servicios", "1", "Agua"]] },
      settings: { name: "settings", columns: [], rows: [] },
    };
    const idx = buildXlsformIndex(wb);
    expect(preguntasParaCuenta(idx.structure, 3).map((n) => n.name)).toEqual(["n_miembros", "servicios"]);
  });
});
