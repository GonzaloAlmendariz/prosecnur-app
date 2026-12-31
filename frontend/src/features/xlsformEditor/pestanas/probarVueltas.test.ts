// H2, H4 y H5 (0.11.3): probar reglas que leen otras respuestas o las vueltas de una repetición.
import { describe, expect, test } from "vitest";
import type { BuilderNode } from "../types";
import { resultadoDeCaso, respuestasDePrueba, vueltasIniciales } from "./probarRestriccionModelo";
import { camposDeVuelta, evaluarConVueltas, lecturasDe, repeticionesFiltradas } from "./probarVueltas";

const nodo = (name: string, base: string, constraint: string) => ({ name, constraint, typeInfo: { base, raw: base, listName: "" } } as BuilderNode);

describe("H4: las otras preguntas que la regla lee tienen valor", () => {
  test("no mayor que otra respuesta: 0 y 5 mujeres con 6 personas se aceptan", () => {
    const n = nodo("mujeres", "integer", ". <= ${n_miembros}");
    expect(resultadoDeCaso(n, "0", { n_miembros: "6" })).toBe("acepta");
    expect(resultadoDeCaso(n, "5", { n_miembros: "6" })).toBe("acepta");
    expect(resultadoDeCaso(n, "7", { n_miembros: "6" })).toBe("rechaza");
  });
  test("exigir solo en algunos casos: con la condición cumplida, -1 pide corregir", () => {
    const n = nodo("edad", "integer", "if(${tiene} = '1', . >= 0, true())");
    expect(resultadoDeCaso(n, "-1", { tiene: "1" })).toBe("rechaza");
    expect(resultadoDeCaso(n, "-1", { tiene: "2" })).toBe("acepta");
  });
  test("cada pregunta leída arranca con un valor de su tipo y lo tecleado manda", () => {
    const tipo = (n: string) => (n === "tiene" ? { base: "select_one", opciones: [{ name: "1" }, { name: "2" }] } : { base: "integer", opciones: [] });
    expect(respuestasDePrueba(["tiene", "n_miembros"], {}, tipo)).toEqual({ tiene: "1", n_miembros: "3" });
    expect(respuestasDePrueba(["tiene", "n_miembros"], { n_miembros: "" }, tipo)).toEqual({ tiene: "1", n_miembros: "" });
  });
});

describe("H2: un solo jefe de hogar se prueba con otras vueltas", () => {
  const n = nodo("parentesco", "select_one", "count(../../miembros[parentesco = '1']) <= 1");
  const tipo = () => ({ base: "select_one", opciones: [{ name: "1" }, { name: "2" }, { name: "3" }] });
  test("las otras vueltas toman opciones distintas", () => {
    expect(camposDeVuelta(n.constraint)).toEqual(["parentesco"]);
    expect(vueltasIniciales(["parentesco"], 2, tipo)).toEqual([{ parentesco: "1" }, { parentesco: "2" }]);
  });
  test("con un jefe en otra vuelta, otro jefe pide corregir; otro parentesco se acepta", () => {
    const otras = [{ parentesco: "1" }, { parentesco: "2" }];
    expect(resultadoDeCaso(n, "1", {}, otras)).toBe("rechaza");
    expect(resultadoDeCaso(n, "2", {}, otras)).toBe("acepta");
    expect(resultadoDeCaso(n, "1", {}, [{ parentesco: "2" }])).toBe("acepta");
  });
  test("una respuesta que no se repite: la igual a otra vuelta pide corregir", () => {
    const u = nodo("nombre", "text", "count(/data/miembros[nombre = current()]) = 1");
    expect(resultadoDeCaso(u, "Ana", {}, [{ nombre: "Ana" }, { nombre: "Luis" }])).toBe("rechaza");
    expect(resultadoDeCaso(u, "Eva", {}, [{ nombre: "Ana" }, { nombre: "Luis" }])).toBe("acepta");
  });
  test("la forma con ${parentesco} se prueba igual", () => {
    const m = nodo("parentesco", "select_one", "count(/data/miembros[${parentesco} = '1']) <= 1");
    expect(resultadoDeCaso(m, "1", {}, [{ parentesco: "1" }])).toBe("rechaza");
  });
});

describe("H5: lo que leen las fórmulas de repetición", () => {
  test("las preguntas del filtro y del final de la ruta cuentan como leídas", () => {
    expect(lecturasDe("count(/data/miembros[edad_m < 18])")).toEqual(["edad_m"]);
    expect(lecturasDe("/data/miembros[parentesco = '1']/nombre_m")).toEqual(["nombre_m", "parentesco"]);
    expect(lecturasDe("jr:choice-name(${a}, '${a}') + ${b}")).toEqual(["a", "b"]);
    expect(repeticionesFiltradas("sum(/data/Part1/miembros[edad_m >= 18]/ingreso)")).toEqual(["miembros"]);
  });
  test("se evalúan sobre las vueltas de prueba", () => {
    const vueltas = [{ edad_m: "40", parentesco: "1", nombre_m: "Ana", ingreso: "1000" }, { edad_m: "12", parentesco: "3", nombre_m: "Luis", ingreso: "" }, { edad_m: "20", parentesco: "3", nombre_m: "Eva", ingreso: "500" }];
    expect(evaluarConVueltas("count(/data/miembros[edad_m < 18])", {}, vueltas)).toBe(1);
    expect(evaluarConVueltas("/data/miembros[parentesco = '1']/nombre_m", {}, vueltas)).toBe("Ana");
    expect(evaluarConVueltas("sum(/data/miembros[edad_m >= 18]/ingreso)", {}, vueltas)).toBe(1500);
    expect(evaluarConVueltas("max(/data/miembros[edad_m >= 18]/edad_m)", {}, vueltas)).toBe(40);
  });
});

describe("vueltas de prueba con números", () => {
  test("cada vuelta toma otro número que su restricción acepta", () => {
    const tipo = () => ({ base: "integer", opciones: [], acepta: (v: string) => Number(v) <= 110 });
    expect(vueltasIniciales(["edad_m"], 3, tipo)).toEqual([{ edad_m: "3" }, { edad_m: "30" }, { edad_m: "18" }]);
  });
});
