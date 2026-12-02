import { describe, expect, it } from "vitest";
import { armarUnidades, unidadDeTabla } from "./modeloUnidades";
import { pregunta } from "./unidadesDePrueba";

// ADR 0157: una pregunta de un grupo que se repite declara su unidad; sus cifras cuentan registros.
describe("unidadDeTabla", () => {
  it("dice registros y encuestados de una pregunta de un grupo que se repite", () => {
    const motivo = pregunta("srv_satisfaccion_why", "text", {
      n_respuestas: 77,
      n_unicas: 70,
      tabla: { clave: "rep_servicios", grupo: "rep_servicios", rotulo: "", n_registros: 868, n_encuestados: 617 },
    });
    const [unidad] = armarUnidades([motivo]);
    expect(unidadDeTabla(unidad)).toBe("Grupo que se repite: 868 registros de 617 encuestados");
  });

  it("no dice nada en una pregunta de la encuesta", () => {
    const [unidad] = armarUnidades([pregunta("RECP04_why", "text", { n_respuestas: 49, n_unicas: 49 })]);
    expect(unidadDeTabla(unidad)).toBeNull();
  });

  it("sin el conteo de encuestados dice solo los registros", () => {
    const p = pregunta("motivo", "text", {
      n_respuestas: 3,
      tabla: { clave: "rep_items", grupo: "rep_items", rotulo: "", n_registros: 1, n_encuestados: null },
    });
    const [unidad] = armarUnidades([p]);
    expect(unidadDeTabla(unidad)).toBe("Grupo que se repite: 1 registro");
  });
});
