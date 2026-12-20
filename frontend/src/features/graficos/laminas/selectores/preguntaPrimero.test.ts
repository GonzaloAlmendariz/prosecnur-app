// G7 (19-12): la pregunta primero; la forma de fábrica de su tipo y lo que le falta a cada forma.
import { describe, expect, it } from "vitest";
import type { GraficadorMetadata } from "../../../../api/graficos";
import type { InventarioPublico } from "../../../../api/graficosInventario";
import { argDePregunta, conPregunta, faltaParaPregunta, formaDeFabrica, formasQueAdmiten, preguntaQueCambia, tipoDePregunta } from "./preguntaPrimero";

const base = (nombre: string, tipoDe: InventarioPublico["tipoDe"]): InventarioPublico => ({
  base: nombre, publico: nombre, n: 10, tipoDe,
  preguntas: { escala: 0, opcion_unica: 0, multiple: 0, orden: 0, numerica: 0, abierta: 0 },
  padron: { declarado: false, valor: null, origen: "", motivo: "" },
});
const meta = (args: GraficadorMetadata["args"]): Pick<GraficadorMetadata, "args"> => ({ args });
const arg = (name: string, tipo_input: string) => ({ name, label: name, tipo_input, grupo: "datos" }) as GraficadorMetadata["args"][number];

describe("preguntaPrimero", () => {
  const inv = [base("docentes", { p1: "escala", sexo: "opcion_unica" }), base("estudiantes", { p1: "opcion_unica", nota: "numerica" })];

  it("el tipo es por base: con prefijo, el de esa base; sin él, el de la base suelta o el de la única que la tiene", () => {
    expect(tipoDePregunta("docentes$p1", inv)).toBe("escala");
    expect(tipoDePregunta("estudiantes$p1", inv)).toBe("opcion_unica");
    expect(tipoDePregunta("p1", inv, "docentes")).toBe("escala");
    expect(tipoDePregunta("p1", inv)).toBeNull();   // dos bases con tipos distintos: no se adivina
    expect(tipoDePregunta("nota", inv)).toBe("numerica");
    expect(tipoDePregunta("", inv)).toBeNull();
    expect(tipoDePregunta("x", [])).toBeNull();
  });

  it("cada tipo tiene su forma de fábrica; dos opciones van en Dicotómica si el registro la ofrece", () => {
    expect(formaDeFabrica("escala")).toBe("p_barras_apiladas");
    expect(formaDeFabrica("opcion_unica")).toBe("p_barras_categoricas");
    expect(formaDeFabrica("orden")).toBe("p_ranking");
    expect(formaDeFabrica("abierta")).toBe("p_citas");
    expect(formaDeFabrica("opcion_unica", 2)).toBe("p_dicotomica");
    expect(formaDeFabrica("opcion_unica", 2, new Set(["p_barras_categoricas"]))).toBe("p_barras_categoricas");
  });

  it("lo que le falta a una forma para dibujar la pregunta, en una línea; nada si la admite o no hay pregunta", () => {
    expect(faltaParaPregunta("p_barras_apiladas", "escala")).toBeNull();
    expect(faltaParaPregunta("p_barras_apiladas", null)).toBeNull();
    expect(faltaParaPregunta("p_barras_apiladas", "abierta")).toMatch(/^Pide una pregunta /);
    expect(faltaParaPregunta("p_citas", "escala")).toMatch(/abierta/);
  });

  it("la pregunta va donde la lee el graficador: `vars` en lista si la pide, si no `var`", () => {
    expect(argDePregunta(meta([arg("var", "variable")]))).toEqual({ nombre: "var", lista: false });
    expect(argDePregunta(meta([arg("var", "variable_opt"), arg("vars", "variables_list")]))).toEqual({ nombre: "vars", lista: true });
    expect(argDePregunta(meta([]))).toBeNull();
    const g = { graficador: "p_barras_multiapiladas", args: { cruce: "sexo" } };
    expect(conPregunta(g, meta([arg("vars", "variables_list")]), "p1")).toEqual({ graficador: "p_barras_multiapiladas", args: { cruce: "sexo", vars: ["p1"] } });
    expect(conPregunta(g, meta([]), "p1")).toBe(g);
  });

  it("cambiar de forma sin elegir otra pregunta conserva la lista entera de la ranura", () => {
    const lista = { graficador: "p_barras_multiapiladas", args: { vars: ["a", "b", "c"] } };
    const vars = meta([arg("vars", "variables_list")]);
    // El selector no escribe la pregunta si el analista no eligió otra.
    expect(preguntaQueCambia(null, "a")).toBeNull();
    expect(preguntaQueCambia("a", "a")).toBeNull();
    expect(preguntaQueCambia("d", "a")).toBe("d");
    // Y si se escribe una que la lista ya trae, la lista no se recorta.
    expect(conPregunta(lista, vars, "b")).toBe(lista);
    expect(conPregunta(lista, vars, "d").args).toEqual({ vars: ["d"] });
  });

  it("cuántas formas de una familia dibujan la pregunta; sin pregunta, todas", () => {
    const entradas = [{ graficadores: ["p_barras_apiladas"] }, { graficadores: ["p_citas"] }, { graficadores: ["p_nube_palabras", "p_citas"] }];
    expect(formasQueAdmiten(entradas, null)).toBe(3);
    expect(formasQueAdmiten(entradas, "abierta")).toBe(2);
    expect(formasQueAdmiten([{ graficadores: ["p_citas"] }], "escala")).toBe(0);
  });
});
