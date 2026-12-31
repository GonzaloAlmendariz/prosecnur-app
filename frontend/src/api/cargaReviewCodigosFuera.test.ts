import { describe, expect, test } from "vitest";
import { normalizeCargaReviewCodigosFuera } from "./cargaReviewCodigosFuera";

describe("códigos fuera de su lista en Carga › Revisión", () => {
  test("lee las preguntas con sus códigos y casos", () => {
    const out = normalizeCargaReviewCodigosFuera({
      n: [1],
      preguntas: [{ variable: ["acuerdo_3"], lista: ["acuerdo"], codigos: ["7"], casos: [1] }],
    });
    expect(out).toMatchObject({ n: 1, preguntas: [{ variable: "acuerdo_3", lista: "acuerdo", codigos: ["7"], casos: 1 }] });
  });

  test("lo resuelto en Validación llega con su fecha y sale de la cuenta", () => {
    const out = normalizeCargaReviewCodigosFuera({ n: [0], resuelto_en: ["2026-12-09T13:10:27Z"], preguntas: [] });
    expect(out).toMatchObject({ n: 0, resueltoEn: "2026-12-09T13:10:27Z" });
  });

  test("sin bloque el motor no dijo nada; con cero preguntas, todo está en su lista", () => {
    expect(normalizeCargaReviewCodigosFuera(null)).toBeNull();
    expect(normalizeCargaReviewCodigosFuera({ n: 0, preguntas: [] })).toMatchObject({ n: 0, preguntas: [] });
  });
});
