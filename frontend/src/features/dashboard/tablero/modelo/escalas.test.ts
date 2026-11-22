import { describe, expect, it } from "vitest";

import { ErrorDeTablero, normalizarFuente, normalizarTablero, tableroVacio } from "./normalizar";
import { capasDe } from "./bases";
import { decidirEscala, listasDeEscala } from "./operaciones";

describe("capa de escalas del documento (contrato E3, sección 8)", () => {
  it("ausente o null se lee vacía; con nombres hace ida y vuelta", () => {
    expect(normalizarTablero({ schema: "tablero/v1" }).escalas).toEqual({});
    // La forma de antes de las varias bases (plana) se lee bajo la base del documento.
    const t = normalizarTablero({ schema: "tablero/v1", bases: { predeterminada: "docentes" }, escalas: { confirmadas: [" likert "], descartadas: ["empleo"] } });
    expect(t.escalas).toEqual({ docentes: { confirmadas: ["likert"], descartadas: ["empleo"] } });
    expect(normalizarTablero(JSON.parse(JSON.stringify(t))).escalas).toEqual(t.escalas);
  });

  it("una lista repetida, a la vez confirmada y descartada, o una clave ajena, falla", () => {
    expect(() => normalizarTablero({ escalas: { confirmadas: ["a", "a"], descartadas: [] } })).toThrow(ErrorDeTablero);
    expect(() => normalizarTablero({ escalas: { confirmadas: ["a"], descartadas: ["a"] } })).toThrow(/a la vez/);
    expect(() => normalizarTablero({ escalas: { docentes: { confirmadas: [], descartadas: [], otras: ["x"] } } })).toThrow(ErrorDeTablero);
    // Una clave que no es de la capa se lee como el nombre de una base, y su valor no es una capa de escalas.
    expect(() => normalizarTablero({ escalas: { confirmadas: ["a"], otras: ["x"] } })).toThrow(ErrorDeTablero);
  });

  it("la fuente trae lo que propone la app y lo que confirmó el analista", () => {
    const f = normalizarFuente({
      base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 1, con_peso: 1 }, ponderado: false, avisos: [],
      variables: [{ variable: "A7", etiqueta: "A7", tipo: "unica", lista: "likert", escala_detectada: true, escala_confirmada: false, ordinal: false, admite_promedio: false, opciones: [], sirve_como_corte: false, categorias: [] }],
    });
    expect(f.variables[0]).toMatchObject({ escala_detectada: true, escala_confirmada: false, admite_promedio: false });
  });

  it("confirmar una lista la saca de las descartadas, y al revés; dejarla por decidir la quita de las dos", () => {
    let t = decidirEscala(tableroVacio(), "docentes", "likert", "confirmada");
    expect(t.escalas).toEqual({ docentes: { confirmadas: ["likert"], descartadas: [] } });
    t = decidirEscala(t, "docentes", "likert", "descartada");
    expect(t.escalas).toEqual({ docentes: { confirmadas: [], descartadas: ["likert"] } });
    expect(decidirEscala(t, "docentes", "likert", "descartada")).toBe(t);
    // Una base sin listas decididas no deja su capa vacía en el documento (el motor tampoco la guarda).
    expect(decidirEscala(t, "docentes", "likert", "pendiente").escalas).toEqual({});
    // La decisión es de la base: la misma lista en otra base sigue por decidir.
    expect(decidirEscala(t, "estudiantes", "likert", "confirmada").escalas).toEqual({
      docentes: { confirmadas: [], descartadas: ["likert"] },
      estudiantes: { confirmadas: ["likert"], descartadas: [] },
    });
    expect(listasDeEscala(capasDe(decidirEscala(tableroVacio(), "docentes", "a", "confirmada"), "docentes").escalas)).toEqual(new Set(["a"]));
  });
});
