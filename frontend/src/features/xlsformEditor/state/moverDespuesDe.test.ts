import { describe, expect, it } from "vitest";
import { parseBuilderStructure } from "../parsing/buildIndex";
import { moverDespuesDe } from "./moverDespuesDe";

const survey = (rows: string[][]) => ({ columns: ["type", "name", "label"], rows });

describe("moverDespuesDe", () => {
  const s = survey([
    ["calculate", "c1", ""],
    ["integer", "a", "A"],
    ["begin_repeat", "r", "R"],
    ["integer", "x", "X"],
    ["end_repeat", "", ""],
    ["integer", "b", "B"],
  ]);
  const st = parseBuilderStructure(s);
  it("lleva un cálculo debajo de una pregunta posterior", () => {
    expect(moverDespuesDe(s.rows, st, 0, 1)?.map((r) => r[1])).toEqual(["a", "c1", "r", "x", "", "b"]);
  });
  it("lo lleva después de una repetición entera", () => {
    expect(moverDespuesDe(s.rows, st, 0, 2)?.map((r) => r[1])).toEqual(["a", "r", "x", "", "c1", "b"]);
  });
  it("hacia arriba también", () => {
    expect(moverDespuesDe(s.rows, st, 5, 1)?.map((r) => r[1])).toEqual(["c1", "a", "b", "r", "x", ""]);
  });
  it("no mete un bloque dentro de sí mismo", () => {
    expect(moverDespuesDe(s.rows, st, 2, 3)).toBeNull();
  });
});
