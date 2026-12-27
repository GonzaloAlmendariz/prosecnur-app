import { describe, expect, it } from "vitest";
import type { FuenteDelTablero, Tablero } from "../../modelo/tipos";
import { avisosDeApariencia, rotulosDeListas } from "./fuentes";

const fuente = {
  variables: [
    { lista: "medio", opciones: [{ codigo: "1", etiqueta: "Radio" }, { codigo: "2", etiqueta: "Televisión" }] },
    { lista: null, opciones: [{ codigo: "1", etiqueta: "Suelta" }] },
  ],
} as unknown as FuenteDelTablero;

describe("avisos de apariencia en la galería", () => {
  it("nombra cada opción con su rótulo de la fuente", () => {
    expect(rotulosDeListas(fuente)).toEqual({ medio: { "1": "Radio", "2": "Televisión" } });
    expect(rotulosDeListas(null)).toEqual({});
  });

  it("un color libre que casi no se distingue del fondo avisa con el nombre de la opción", () => {
    const t = { tema: { modo: "claro" }, paletas: { base: { medio: { "1": "#f2f2f2" } } } } as unknown as Tablero;
    expect(avisosDeApariencia(t, fuente).map((a) => a.texto)).toEqual([expect.stringContaining('#F2F2F2 de "Radio"')]);
    expect(avisosDeApariencia({ ...t, paletas: {} } as Tablero, fuente)).toEqual([]);
  });
});
