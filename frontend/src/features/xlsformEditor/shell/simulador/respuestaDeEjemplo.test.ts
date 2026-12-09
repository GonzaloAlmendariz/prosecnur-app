// "Responder la sección": la respuesta de ejemplo respeta las opciones visibles y la restricción; si nada la cumple,
// la pregunta queda sin responder en vez de llevarse un valor que la prueba rechazaría.
import { describe, expect, test } from "vitest";
import { TEXTO_DE_EJEMPLO, ejemploDelMensaje, opcionesQueAbren, respuestaDeEjemplo, type NodoParaEjemplo } from "./respuestaDeEjemplo";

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

  test("con preferidas, elige la opción que abre algo", () => {
    const abren = opcionesQueAbren("acepta", ["${acepta} = '1'", "selected(${otra}, 'x')", "selected( ${acepta} , '3')"]);
    expect([...abren].sort()).toEqual(["1", "3"]);
    for (let k = 0; k < 10; k++) expect(["1", "3"]).toContain(respuestaDeEjemplo(nodo("select_one", "", "acepta"), ["1", "2", "3"], {}, Math.random, new Date(), abren));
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

  test("un texto con formato toma el ejemplo que da el mensaje de la regla", () => {
    const n = { ...nodo("text", "regex(., '^[A-Z]{3}[0-9]{4}$')"), constraint_message: "Use 3 letras mayúsculas y 4 dígitos, por ejemplo ABC1234." };
    expect(respuestaDeEjemplo(n, null, {}, fijo)).toBe("ABC1234");
    expect(ejemploDelMensaje("Sin ejemplo")).toBeNull();
  });

  test("un rango elige un valor de su riel", () => {
    const n = { ...nodo("range"), parameters: "start=1 end=5 step=2" };
    for (let k = 0; k < 10; k++) expect(["1", "3", "5"]).toContain(respuestaDeEjemplo(n, null, {}, Math.random));
  });

  test("texto y fecha llevan su valor de ejemplo; la hora no se llena", () => {
    expect(respuestaDeEjemplo(nodo("text"), null, {}, fijo)).toBe(TEXTO_DE_EJEMPLO);
    expect(respuestaDeEjemplo(nodo("date"), null, {}, fijo, new Date(2026, 11, 9))).toBe("2026-12-09");
    expect(respuestaDeEjemplo(nodo("time"), null, {}, fijo)).toBeNull();
  });
});
