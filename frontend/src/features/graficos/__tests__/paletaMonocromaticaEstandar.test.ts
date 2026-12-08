// P37: "Completar todos los colores" pone la primera combinación del estándar (para tres a siete opciones sin orden,
// la rampa "Pulso azules"). Esa paleta no puede avisar de inmediato que sus colores son muy parecidos.
import { describe, expect, test } from "vitest";
import { combinacionesPara } from "../estilo/modeloColoresRespuestas";
import { _isMonochromaticPalette } from "../usePlanValidator";

describe("aviso de paleta monocromática y el estándar", () => {
  test("la combinación que deja Completar todos los colores no avisa, de 3 a 7 opciones", () => {
    for (const n of [3, 4, 5, 6, 7]) {
      const opciones = Array.from({ length: n }, (_, i) => `Opción ${i + 1}`);
      const completada = combinacionesPara(opciones)[0].colores;
      expect(_isMonochromaticPalette(completada)).toBe(false);
    }
  });

  test("una paleta propia de azules casi iguales sigue avisando", () => {
    expect(_isMonochromaticPalette({ a: "#1F3A93", b: "#1E3F99", c: "#22449E" })).toBe(true);
  });
});
