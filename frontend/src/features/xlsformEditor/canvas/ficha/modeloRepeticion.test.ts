// Mata: una repetición cuyo número de vueltas solo se puede escribir a mano en el Editor XLSForm, y una ficha que no
// lee de vuelta el repeat_count que ya trae el formulario (actividad de la capacitación, 2026-12-04).
import { describe, expect, it } from "vitest";
import { buildXlsformIndex } from "../../parsing/buildIndex";
import type { XlsformEditorWorkbook } from "../../types";
import { calcularValores } from "../../shell/simulador/calculosPrueba";
import { claveInstancia, contextoDePrueba } from "../../shell/simulador/repeticionesPrueba";
import {
  calculosDeVuelta,
  calculosPendientes,
  escribirCalculosDeVuelta,
  escribirCuenta,
  leerCuenta,
  preguntasParaCuenta,
} from "./modeloRepeticion";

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

  it("no ofrece preguntas de otra repetición, sí las de la que la contiene (C11)", () => {
    const wb: XlsformEditorWorkbook = {
      survey: {
        name: "survey",
        columns: ["type", "name", "label"],
        rows: [
          ["integer", "n", "Personas"],
          ["begin_repeat", "parcelas", "Parcelas"],
          ["integer", "n_cultivos", "Cultivos"],
          ["end_repeat", "", ""],
          ["begin_repeat", "miembros", "Miembros"],
          ["integer", "n_episodios", "Episodios"],
          ["begin_repeat", "episodios", "Episodios"],
          ["text", "x", "X"],
          ["end_repeat", "", ""],
          ["end_repeat", "", ""],
        ],
      },
      choices: { name: "choices", columns: ["list_name", "name", "label"], rows: [] },
      settings: { name: "settings", columns: [], rows: [] },
    };
    const idx = buildXlsformIndex(wb);
    expect(preguntasParaCuenta(idx.structure, 4).map((n) => n.name)).toEqual(["n"]);
    expect(preguntasParaCuenta(idx.structure, 6).map((n) => n.name)).toEqual(["n", "n_episodios"]);
  });
});

// Mata: una repetición por programa marcado (PDM de ACNUR) que obliga a escribir selected-at y jr:choice-name a mano, y
// un botón que duplica los cálculos o deja la fórmula citando la pregunta vieja.
describe("la opción de cada vuelta", () => {
  const libro = (): XlsformEditorWorkbook => ({
    survey: {
      name: "survey",
      columns: ["type", "name", "label", "repeat_count"],
      rows: [
        ["select_multiple programas", "programas", "¿Qué programas recibe?", ""],
        ["select_multiple programas", "otros", "Otros", ""],
        ["begin_repeat", "prog", "Programa", "count-selected(${programas})"],
        ["integer", "meses", "¿Cuántos meses lleva recibiendo ${prog_nombre}?", ""],
        ["end_repeat", "", "", ""],
      ],
    },
    choices: {
      name: "choices",
      columns: ["list_name", "name", "label"],
      rows: [["programas", "efectivo", "Asistencia en efectivo"], ["programas", "salud", "Atención de salud"]],
    },
    settings: { name: "settings", columns: [], rows: [] },
  });

  it("crea el código y el texto al inicio de la repetición, con nombres de la repetición", () => {
    const wb = libro();
    const antes = calculosDeVuelta(buildXlsformIndex(wb).structure, 2);
    expect(antes).toEqual({ codigo: null, texto: null });
    expect(calculosPendientes(antes, "programas")).toBe(true);
    expect(escribirCalculosDeVuelta(wb, 2, "prog", "programas", antes)).toEqual({ codigo: "prog_codigo", texto: "prog_nombre" });
    expect(wb.survey.rows.slice(3, 5).map((r) => [r[0], r[1]])).toEqual([["calculate", "prog_codigo"], ["calculate", "prog_nombre"]]);
    const structure = buildXlsformIndex(wb).structure;
    const despues = calculosDeVuelta(structure, 2);
    expect(despues.codigo?.name).toBe("prog_codigo");
    expect(despues.texto?.name).toBe("prog_nombre");
    expect(calculosPendientes(despues, "programas")).toBe(false);

    // Probar formulario: una vuelta por programa marcado, cada una con su texto.
    const etiqueta = (p: string, v: string) => (p === "programas" ? { efectivo: "Asistencia en efectivo", salud: "Atención de salud" }[v] : undefined);
    const ctx = contextoDePrueba(structure, { programas: ["efectivo", "salud"] }, 1, etiqueta, {}, calcularValores);
    expect(ctx.instancias.get("prog")).toBe(2);
    expect(ctx.valores[claveInstancia("prog_nombre", 1)]).toBe("Asistencia en efectivo");
    expect(ctx.valores[claveInstancia("prog_nombre", 2)]).toBe("Atención de salud");
  });

  it("si la repetición pasa a contar otra pregunta, reescribe los mismos cálculos sin duplicarlos", () => {
    const wb = libro();
    escribirCalculosDeVuelta(wb, 2, "prog", "programas", calculosDeVuelta(buildXlsformIndex(wb).structure, 2));
    const existentes = calculosDeVuelta(buildXlsformIndex(wb).structure, 2);
    expect(calculosPendientes(existentes, "otros")).toBe(true);
    escribirCalculosDeVuelta(wb, 2, "prog", "otros", existentes);
    expect(wb.survey.rows).toHaveLength(7);
    const c = calculosDeVuelta(buildXlsformIndex(wb).structure, 2);
    expect(c.codigo?.pregunta).toBe("otros");
    expect(c.texto?.pregunta).toBe("otros");
  });

  it("un nombre ya tomado no se pisa", () => {
    const wb = libro();
    wb.survey.rows.unshift(["text", "prog_nombre", "Nombre del programa", ""]);
    expect(escribirCalculosDeVuelta(wb, 3, "prog", "programas", { codigo: null, texto: null }).texto).toBe("prog_nombre_2");
  });
});
