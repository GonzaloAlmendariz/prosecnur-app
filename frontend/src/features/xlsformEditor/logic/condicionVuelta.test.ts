// Condiciones por vuelta con el armador de condiciones (C6): "aparece solo en la primera vuelta" (`position(..) = 1`)
// se arma y se vuelve a leer como una fila, con "El número de esta vuelta" como una variable más. Mata: la condición por
// vuelta que solo se podía escribir a mano, y la variable virtual escrita como `${@vuelta}`.
import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { parseExpressionStrict as parseExpr } from "./parse";
import { serializeExpression as serializeExpr } from "./serialize";
import { expandCondition, tryBuildLogicTree, tryFlattenCondition, VUELTA } from "./conditionAdapter";
import { alcanceConVuelta } from "./repeticiones";

const ida = (src: string) => {
  const flat = tryFlattenCondition(parseExpr(src));
  return { flat, vuelta: flat ? serializeExpr(expandCondition(flat)) : null };
};

describe("condición por vuelta (C6)", () => {
  it("el número de esta vuelta comparado con una cifra es una fila", () => {
    const r = ida("position(..) = 1");
    expect(r.flat?.variableName).toBe(VUELTA);
    expect(r.flat?.predicate).toMatchObject({ kind: "compare", op: "=" });
    expect(r.vuelta).toBe("position(..) = 1");
    expect(ida("position(..) > 2").vuelta).toBe("position(..) > 2");
  });

  it("un rango de vueltas se lee como está entre", () => {
    const r = ida("position(..) >= 2 and position(..) <= 4");
    expect(r.flat?.predicate.kind).toBe("between");
    expect(r.vuelta).toBe("position(..) >= 2 and position(..) <= 4");
  });

  it("junto con otra condición queda en el árbol de filas", () => {
    const arbol = tryBuildLogicTree(parseExpr("position(..) = 1 and ${edad} >= 18"));
    expect(arbol).not.toBeNull();
  });

  it("la variable solo se ofrece en una fila que vive en una repetición", () => {
    const estructura = parseBuilderStructure({
      columns: ["type", "name", "label"],
      rows: [
        ["integer", "n", "Número"],
        ["begin_repeat", "miembros", "Miembro"],
        ["text", "nombre", "Nombre"],
        ["end_repeat", "miembros", ""],
      ],
    });
    const scope = { variables: [], catalogsByListName: new Map() };
    const nodo = (nombre: string) => [...estructura.byRow.values()].find((n) => n.name === nombre)!;
    const dentro = alcanceConVuelta(scope, nodo("nombre"), estructura);
    expect(dentro.variables.map((v) => v.name)).toEqual([VUELTA]);
    expect(dentro.variables[0]!.label).toBe("El número de esta vuelta");
    expect(alcanceConVuelta(scope, nodo("n"), estructura)).toBe(scope);
  });
});
