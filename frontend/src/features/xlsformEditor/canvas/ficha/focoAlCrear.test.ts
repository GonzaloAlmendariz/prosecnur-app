import { expect, test } from "vitest";
import { pedirFocoAlCrear, tomarFocoAlCrear } from "./focoAlCrear";

test("el foco al crear se entrega una sola vez y solo a la fila que lo pidió", () => {
  pedirFocoAlCrear("pregunta_9");
  expect(tomarFocoAlCrear("pregunta_8")).toBe(false);
  expect(tomarFocoAlCrear("pregunta_9")).toBe(true);
  expect(tomarFocoAlCrear("pregunta_9")).toBe(false);
});
