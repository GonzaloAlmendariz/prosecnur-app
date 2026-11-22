import { describe, expect, it } from "vitest";

import { ErrorDeTablero, normalizarFuente, normalizarTablero, tableroVacio } from "./normalizar";
import { decidirEscala, listasDeEscala } from "./operaciones";

describe("capa de escalas del documento (contrato E3, sección 8)", () => {
  it("ausente o null se lee vacía; con nombres hace ida y vuelta", () => {
    expect(normalizarTablero({ schema: "tablero/v1" }).escalas).toEqual({ confirmadas: [], descartadas: [] });
    const t = normalizarTablero({ schema: "tablero/v1", escalas: { confirmadas: [" likert "], descartadas: ["empleo"] } });
    expect(t.escalas).toEqual({ confirmadas: ["likert"], descartadas: ["empleo"] });
    expect(normalizarTablero(JSON.parse(JSON.stringify(t))).escalas).toEqual(t.escalas);
  });

  it("una lista repetida, a la vez confirmada y descartada, o una clave ajena, falla", () => {
    expect(() => normalizarTablero({ escalas: { confirmadas: ["a", "a"], descartadas: [] } })).toThrow(ErrorDeTablero);
    expect(() => normalizarTablero({ escalas: { confirmadas: ["a"], descartadas: ["a"] } })).toThrow(/a la vez/);
    expect(() => normalizarTablero({ escalas: { confirmadas: [], descartadas: [], otras: [] } })).toThrow(ErrorDeTablero);
  });

  it("la fuente trae lo que propone la app y lo que confirmó el analista", () => {
    const f = normalizarFuente({
      base: "b", bases: ["b"], casos: { cuentan: 1, con_peso: 1 }, ponderado: false, avisos: [],
      variables: [{ variable: "A7", etiqueta: "A7", tipo: "unica", lista: "likert", escala_detectada: true, escala_confirmada: false, ordinal: false, admite_promedio: false, opciones: [], sirve_como_corte: false, categorias: [] }],
    });
    expect(f.variables[0]).toMatchObject({ escala_detectada: true, escala_confirmada: false, admite_promedio: false });
  });

  it("confirmar una lista la saca de las descartadas, y al revés; dejarla por decidir la quita de las dos", () => {
    let t = decidirEscala(tableroVacio(), "likert", "confirmada");
    expect(t.escalas).toEqual({ confirmadas: ["likert"], descartadas: [] });
    t = decidirEscala(t, "likert", "descartada");
    expect(t.escalas).toEqual({ confirmadas: [], descartadas: ["likert"] });
    expect(decidirEscala(t, "likert", "descartada")).toBe(t);
    expect(decidirEscala(t, "likert", "pendiente").escalas).toEqual({ confirmadas: [], descartadas: [] });
    expect(listasDeEscala(decidirEscala(tableroVacio(), "a", "confirmada"))).toEqual(new Set(["a"]));
  });
});
