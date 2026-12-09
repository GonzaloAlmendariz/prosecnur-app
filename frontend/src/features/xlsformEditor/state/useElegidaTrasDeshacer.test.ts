import { describe, expect, test } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { codigoElegido, filaDeCodigo } from "./useElegidaTrasDeshacer";

const hoja = (filas: string[][]) => ({ name: "survey", columns: ["type", "name", "label"], rows: filas });

describe("la elegida sigue a su pieza tras deshacer", () => {
  test("el código de la elegida se busca en la estructura nueva, no por número de fila", () => {
    const antes = parseBuilderStructure(hoja([["integer", "edad", "Edad"], ["text", "nombre", "Nombre"], ["text", "dni", "DNI"]]));
    const codigo = codigoElegido(antes, { kind: "survey", rowIndex: 2 });
    expect(codigo).toBe("dni");
    const despues = parseBuilderStructure(hoja([["text", "dni", "DNI"], ["integer", "edad", "Edad"], ["text", "nombre", "Nombre"]]));
    expect(filaDeCodigo(despues, codigo!)).toBe(0);
  });
  test("una pieza que ya no existe no da fila", () => {
    const s = parseBuilderStructure(hoja([["integer", "edad", "Edad"]]));
    expect(filaDeCodigo(s, "dni")).toBeNull();
    expect(codigoElegido(s, null)).toBeNull();
  });
});
