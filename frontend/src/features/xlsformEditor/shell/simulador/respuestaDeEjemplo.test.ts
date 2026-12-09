// "Responder la sección": la respuesta de ejemplo respeta las opciones visibles y la restricción; si nada la cumple,
// la pregunta queda sin responder en vez de llevarse un valor que la prueba rechazaría.
import { describe, expect, test } from "vitest";
import { TEXTO_DE_EJEMPLO, respuestaDeEjemplo, type NodoParaEjemplo } from "./respuestaDeEjemplo";

const nodo = (base: string, constraint = "", name = "p"): NodoParaEjemplo => ({
  name, constraint, constraint_message: "", relevant: "", calculation: "", choiceFilter: "", typeInfo: { base },
});
const fijo = () => 0.42;

describe("respuesta de ejemplo", () => {
  test("una selección elige entre las opciones visibles y nunca Otro", () => {
    for (let k = 0; k < 20; k++) {
      const v = respuestaDeEjemplo(nodo("select_one"), ["a", "b", "other"], {}, Math.random);
      expect(["a", "b"]).toContain(v);
    }
    expect(respuestaDeEjemplo(nodo("select_one"), [], {}, fijo)).toBeNull();
  });

  test("la múltiple marca una opción", () => {
    const v = respuestaDeEjemplo(nodo("select_multiple"), ["x"], {}, fijo);
    expect(v).toEqual(["x"]);
  });

  test("un número cumple la restricción de rango", () => {
    for (let k = 0; k < 20; k++) {
      const v = Number(respuestaDeEjemplo(nodo("integer", ". >= 1 and . <= 20"), null, {}, Math.random));
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(20);
    }
  });

  test("un número que depende de otra respuesta la lee", () => {
    const v = Number(respuestaDeEjemplo(nodo("integer", ". <= ${total}", "parte"), null, { total: "3" }, Math.random));
    expect(v).toBeLessThanOrEqual(3);
  });

  test("sin un valor de ejemplo que cumpla la regla, queda sin responder", () => {
    expect(respuestaDeEjemplo(nodo("integer", ". > 1000"), null, {}, fijo)).toBeNull();
    expect(respuestaDeEjemplo(nodo("text", "regex(., '^[A-Z]{3}[0-9]{4}$')"), null, {}, fijo)).toBeNull();
  });

  test("texto y fecha llevan su valor de ejemplo; la hora no se llena", () => {
    expect(respuestaDeEjemplo(nodo("text"), null, {}, fijo)).toBe(TEXTO_DE_EJEMPLO);
    expect(respuestaDeEjemplo(nodo("date"), null, {}, fijo, new Date(2026, 11, 9))).toBe("2026-12-09");
    expect(respuestaDeEjemplo(nodo("time"), null, {}, fijo)).toBeNull();
  });
});
