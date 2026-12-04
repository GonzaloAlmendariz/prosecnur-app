import { describe, expect, it } from "vitest";
import { elegidasCompletas, resumenVarias, type Opcion } from "./opciones";

const op = (valor: string, rotulo: string): Opcion => ({ valor, rotulo });
const bilingues = [
  op("staff", "El personal no fue amable o empático Staff was not friendly or empathetic"),
  op("other", "Otro obstáculo Another obstacle"),
  op("none", "Ningún obstáculo o dificultad I didn't identify any obstacles or difficulties"),
];
const preguntas: Opcion[] = ["p1", "p2", "p3"].map((n) => ({ valor: n, rotulo: `Pregunta ${n}`, pregunta: { nombre: n, tipo: "select_one" } }));

describe("resumenVarias", () => {
  it("sin elegidas dice qué recibe", () => {
    expect(resumenVarias(bilingues, [], " o ", "Elegir opciones")).toBe("Elegir opciones");
  });

  it("una o dos opciones se leen enteras, unidas por la conjunción de la pieza", () => {
    expect(resumenVarias(bilingues, ["other"], " o ")).toBe("Otro obstáculo Another obstacle");
    expect(resumenVarias(bilingues, ["other", "none"], " o ")).toBe(
      "Otro obstáculo Another obstacle o Ningún obstáculo o dificultad I didn't identify any obstacles or difficulties",
    );
  });

  it("desde la tercera opción nombra la primera en el orden de la lista y cuenta las demás", () => {
    expect(resumenVarias(bilingues, ["none", "other", "staff"], " o ")).toBe(
      "El personal no fue amable o empático Staff was not friendly or empathetic y 2\u00a0más",
    );
  });

  it("las preguntas se resumen desde la segunda, como antes", () => {
    expect(resumenVarias(preguntas, ["p1"], ", ")).toBe("Pregunta p1");
    expect(resumenVarias(preguntas, ["p1", "p2"], ", ")).toBe("Pregunta p1 y 1\u00a0más");
  });
});

describe("elegidasCompletas", () => {
  it("lista todas las elegidas para el nombre accesible, aunque el disparador las resuma", () => {
    expect(elegidasCompletas(bilingues, ["other", "none", "staff"], " o ")).toBe(
      "El personal no fue amable o empático Staff was not friendly or empathetic o Otro obstáculo Another obstacle o Ningún obstáculo o dificultad I didn't identify any obstacles or difficulties",
    );
    expect(elegidasCompletas(bilingues, [], " o ")).toBe("");
  });
});
