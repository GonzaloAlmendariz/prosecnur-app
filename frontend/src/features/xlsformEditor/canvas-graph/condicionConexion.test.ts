// Contraste del manual con el código (2026-12-01): E1, E2, E3 y la mejora 1 del Mapa de lógica.
import { describe, expect, it } from "vitest";
import { claseDeOrigen, combinarCondicion, expresionDeCondicion, operadoresDe, quitarRama, reemplazarRama } from "./condicionConexion";

describe("condición de una conexión", () => {
  it("E1: desde una selección múltiple escribe selected(), nunca ${x} = 'v'", () => {
    const clase = claseDeOrigen("select_multiple");
    expect(operadoresDe(clase).map((o) => o.op)).toEqual(["exists", "missing", "includes", "not_includes"]);
    expect(expresionDeCondicion("p2", clase, "includes", "3")).toBe("selected(${p2}, '3')");
    expect(expresionDeCondicion("p2", clase, "not_includes", "3")).toBe("not(selected(${p2}, '3'))");
    expect(expresionDeCondicion("p2", clase, "equals", "3")).toBe("selected(${p2}, '3')");
  });

  it("selección única sigue con = y !=", () => {
    expect(expresionDeCondicion("sexo", claseDeOrigen("select_one"), "equals", "1")).toBe("${sexo} = '1'");
  });

  it("mejora 1: un número ofrece mayor, menor, al menos, como máximo y entre, sin comillas", () => {
    const clase = claseDeOrigen("integer");
    expect(operadoresDe(clase).map((o) => o.op)).toEqual(["exists", "missing", "equals", "not_equals", "gt", "lt", "gte", "lte", "between"]);
    expect(expresionDeCondicion("edad", clase, "gt", "17")).toBe("${edad} > 17");
    expect(expresionDeCondicion("edad", clase, "between", "18", "65")).toBe("${edad} >= 18 and ${edad} <= 65");
  });

  it("combinar no repite una rama que ya estaba", () => {
    expect(combinarCondicion("${a} = '1' or ${b} = '2'", "${b} = '2'", "or")).toBe("${a} = '1' or ${b} = '2'");
    expect(combinarCondicion("${a} = '1'", "${b} = '2'", "and")).toBe("${a} = '1' and ${b} = '2'");
  });

  it("E2: editar reemplaza solo la rama del origen", () => {
    expect(reemplazarRama("${a} = '1' and ${b} = '2'", "b", "${b} = '3'")).toBe("${a} = '1' and ${b} = '3'");
    expect(reemplazarRama("${b} = '2'", "b", "${b} != ''")).toBe("${b} != ''");
  });

  it("E3: eliminar quita solo la rama del origen; sola, deja la pregunta sin condición", () => {
    expect(quitarRama("${a} = '1' or ${b} = '2'", "b")).toBe("${a} = '1'");
    expect(quitarRama("${b} = '2'", "b")).toBe("");
  });
});
