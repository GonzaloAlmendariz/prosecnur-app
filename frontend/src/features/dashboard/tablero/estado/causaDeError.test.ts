import { describe, expect, it } from "vitest";

import { causaEnLlano } from "./causaDeError";

const error = (code: string, message: string) => Object.assign(new Error(`${message} · ${code}`), { code });
const rotulo = (v: string) => ({ A7_trust: "Huyen por violencia" })[v] ?? v;

describe("causa en llano de un error del motor", () => {
  it("extremos en una lista no confirmada: la causa y el camino a Datos > Preguntas, sin nombres internos", () => {
    const c = causaEnLlano(error("E_TABLERO_CONSULTA", "La agrupación 'favorable' de 'A7_trust' solo vale en una escala confirmada; la lista 'likert' no lo está."), rotulo);
    expect(c.mensaje).toBe("Los extremos de esta pregunta necesitan que su lista esté confirmada como escala en Datos.");
    expect(c.enlace).toEqual({ texto: "Ir a Datos", href: "/tablero?seccion=datos&pestana=preguntas" });
  });

  it("un código que la pregunta no tiene nombra la pregunta por su rótulo", () => {
    const c = causaEnLlano(error("E_TABLERO_CONSULTA", "La agrupación 'otros' de 'A7_trust' cita el código '77', que la pregunta no tiene."), rotulo);
    expect(c.mensaje).toBe("Una agrupación de Huyen por violencia suma una opción que la pregunta no tiene.");
    expect(c.enlace?.href).toBe("/tablero?seccion=datos&pestana=agrupaciones");
  });

  it("tope de dos preguntas y promedio fuera de una escala", () => {
    expect(causaEnLlano(error("E_TABLERO_CORTE", "La cifra suma 3 variables entre filtros y segmento del cruce; el tope es 2."), rotulo).mensaje)
      .toBe("Esta cifra sumaría más de dos preguntas entre filtros y cruce.");
    expect(causaEnLlano(error("E_TABLERO_MEDIDA", "'A7_trust' no es una escala confirmada para el promedio."), rotulo).mensaje)
      .toBe("El promedio solo se calcula en una pregunta confirmada como escala en Datos.");
  });

  it("lo no previsto dice un texto general y nunca muestra el código ni el nombre interno", () => {
    const c = causaEnLlano(error("E_INTERNAL", "Fallo en 'A7_trust'"), rotulo);
    expect(c.mensaje).toBe("Esta cifra no se pudo calcular.");
    for (const m of [c.mensaje]) {
      expect(m).not.toMatch(/E_[A-Z_]+|A7_trust|likert/);
    }
    expect(causaEnLlano(new Error("red caída"), rotulo).mensaje).toBe("Esta cifra no se pudo calcular.");
  });
});
