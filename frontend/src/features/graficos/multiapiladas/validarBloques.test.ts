import { describe, expect, it } from "vitest";
import { evaluateScaleCompat, type ScaleVar } from "../multiApiladasScale";
import { problemasDelGrafico } from "./validarBloques";
import { resumenDeBloque } from "./resumenBloque";

const v = (name: string, labels: string[]): ScaleVar => ({ name, scale_signature: labels.join("|"), choices: labels.map((label, i) => ({ name: String(i + 1), label })) });
const ACUERDO = ["En desacuerdo", "De acuerdo", "Totalmente de acuerdo"];
const VARS = [v("p20_1", ACUERDO), v("p20_2", ACUERDO), v("p19", ["Sí", "No"])];
const resolver = (ref: string) => VARS.find((x) => x.name === ref);
const mensajes = (args: Record<string, unknown>) => problemasDelGrafico(args, resolver).map((b) => b.map((p) => p.mensaje));

describe("problemas por bloque", () => {
  it("un bloque de acuerdo y otro de Sí/No no dan error de escala", () => {
    expect(mensajes({ modo: "multilista", bloques: [{ modo: "var", vars: ["p20_1", "p20_2"] }, { modo: "var", vars: ["p19"] }] })).toEqual([[], []]);
  });
  it("mezclar escalas en un bloque se avisa con la escala que no coincide", () => {
    expect(mensajes({ modo: "var", vars: ["p20_1", "p19"] })).toEqual([["1 pregunta tiene otra escala: Sí / No."]]);
    expect(evaluateScaleCompat(["p20_1", "p19"], resolver).message).toContain("Cada escala va en su propio bloque.");
  });
  it("G12: un bloque por grupos junto a otros avisa; solo, no", () => {
    const grupos = { modo: "cruce", var: "p19", cruces: "sexo" };
    expect(mensajes(grupos)).toEqual([[]]);
    const [uno, dos] = mensajes({ modo: "multilista", bloques: [{ modo: "var", vars: ["p20_1"] }, grupos] });
    expect(uno).toEqual([]);
    expect(dos[0]).toContain("demasiado desagregado");
  });
  it("dice lo que falta", () => {
    expect(mensajes({ modo: "cruce" })).toEqual([["Falta al menos una pregunta.", "Falta la variable de grupo."]]);
    expect(mensajes({ modo: "var_cruce", vars: { t: [] }, titulos_grupo: { t: "Trámites" } })).toEqual([['El enunciado "Trámites" no tiene preguntas.']]);
  });
});

it("el resumen de un bloque contraído nombra lo que compara, con el número concordado", () => {
  expect(resumenDeBloque({ modo: "var", vars: ["a"] })).toBe("1 pregunta");
  expect(resumenDeBloque({ modo: "var_cruce", vars: ["a", "b"], cruces: "sexo" })).toBe("2 preguntas por grupos");
  expect(resumenDeBloque({ modo: "var_cruce", vars: { t: ["d$a", "e$a"] } })).toBe("1 enunciado, 2 barras");
});
