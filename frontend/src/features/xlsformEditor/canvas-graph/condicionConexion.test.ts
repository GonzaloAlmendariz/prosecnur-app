// Contraste del manual con el código (2026-12-01): E1, E2, E3 y la mejora 1 del Mapa de lógica.
import { describe, expect, it } from "vitest";
import { claseDeOrigen, combinarCondicion, expresionDeCondicion, operadoresDe, operadorInicial, quitarRama, reemplazarRama } from "./condicionConexion";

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

// Gonzalo (2026-12-03): "una conexión que diga: o marca esto, o esto, o esto". Antes se elegía una sola opción y había
// que dibujar la flecha otra vez por cada una.
describe("varias opciones en una conexión", () => {
  it("incluye varias es basta con una; no incluye varias es ninguna", () => {
    expect(expresionDeCondicion("temas", "varias", "includes", ["2", "4", "7"])).toBe("(selected(${temas}, '2') or selected(${temas}, '4') or selected(${temas}, '7'))");
    expect(expresionDeCondicion("temas", "varias", "not_includes", ["2", "4"])).toBe("not(selected(${temas}, '2')) and not(selected(${temas}, '4'))");
  });
  it("en una selección única, es igual a varias es una de ellas", () => {
    expect(expresionDeCondicion("acepta", "una", "equals", ["1", "3"])).toBe("(${acepta} = '1' or ${acepta} = '3')");
    expect(expresionDeCondicion("acepta", "una", "not_equals", ["1", "3"])).toBe("${acepta} != '1' and ${acepta} != '3'");
  });
  it("con una sola opción escribe lo de siempre", () => {
    expect(expresionDeCondicion("temas", "varias", "includes", ["2"])).toBe("selected(${temas}, '2')");
    expect(expresionDeCondicion("temas", "varias", "includes", "2")).toBe("selected(${temas}, '2')");
  });
});

describe("operador al abrir el panel", () => {
  it("desde una selección con lista abre en una respuesta, no en 'tiene un valor'", () => {
    expect(operadorInicial("una", true)).toBe("equals");
    expect(operadorInicial("varias", true)).toBe("includes");
    expect(operadorInicial("una", false)).toBe("exists");
    expect(operadorInicial("numero", false)).toBe("exists");
  });
});
