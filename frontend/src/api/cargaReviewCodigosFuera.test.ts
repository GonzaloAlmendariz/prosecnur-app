import { describe, expect, test } from "vitest";
import { normalizeCargaReviewCodigosFuera } from "./cargaReviewCodigosFuera";

describe("códigos fuera de su lista en Carga › Revisión", () => {
  test("lee las preguntas con sus códigos y casos", () => {
    const out = normalizeCargaReviewCodigosFuera({
      n: [1],
      preguntas: [{ variable: ["acuerdo_3"], lista: ["acuerdo"], codigos: ["7"], casos: [1] }],
    });
    expect(out).toEqual({ n: 1, preguntas: [{ variable: "acuerdo_3", lista: "acuerdo", codigos: ["7"], casos: 1 }] });
  });

  test("sin bloque el motor no dijo nada; con cero preguntas, todo está en su lista", () => {
    expect(normalizeCargaReviewCodigosFuera(null)).toBeNull();
    expect(normalizeCargaReviewCodigosFuera({ n: 0, preguntas: [] })).toEqual({ n: 0, preguntas: [] });
  });
});
