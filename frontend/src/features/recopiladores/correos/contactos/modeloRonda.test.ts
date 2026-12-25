import { expect, test } from "vitest";

import { normalizarListaDeLaRonda } from "../../../../api/mailRonda";
import { cifrasDeLaRonda } from "./modeloRonda";

const oferta = (cambio: Record<string, unknown> = {}) => {
  const o = normalizarListaDeLaRonda({ ok: true, disponible: true, origen: "Lista de la ronda 1", corte: "2026-12-10T23:05:00Z", entran: 1494, sin_respuesta: 1472, parciales: 22, efectivas: 295, rechazos: 11, ...cambio });
  if (!o.disponible) throw new Error("sin oferta");
  return o;
};

test("las parciales entran en la lista y quedan fuera efectivas y rechazos", () => {
  expect(cifrasDeLaRonda(oferta())).toEqual({ titulo: "1,472 sin respuesta y 22 con respuesta parcial", fuera: "Quedan fuera 295 con respuesta completa y 11 rechazos." });
});

test("sin parciales ni personas fuera no se nombran", () => {
  expect(cifrasDeLaRonda(oferta({ parciales: 0, efectivas: 0, rechazos: 0 }))).toEqual({ titulo: "1,472 sin respuesta", fuera: "" });
  expect(cifrasDeLaRonda(oferta({ efectivas: 1, rechazos: 0 })).fuera).toBe("Queda fuera 1 con respuesta completa.");
});

test("un corte sin respuestas llega como no disponible, con su motivo", () => {
  expect(normalizarListaDeLaRonda({ ok: true, disponible: false, motivo: "Es la primera ronda de este público." })).toEqual({ disponible: false, motivo: "Es la primera ronda de este público." });
});
