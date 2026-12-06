import { describe, expect, test } from "vitest";
import { declaracionesConDetectados } from "./useDeclaracionDeEstados";

describe("declaracionesConDetectados", () => {
  test("confirmar sin cambios guarda cada status detectado en su familia", () => {
    const res = declaracionesConDetectados([], [
      { crudo: "No contesta", value: 205, familia: "sin_contacto", confirmado: false },
      { crudo: "Rechazo", value: 76, familia: "rechazo", confirmado: false },
    ]);
    expect(res).toEqual([
      { familia: "sin_contacto", color: "", crudos: ["No contesta"] },
      { familia: "rechazo", color: "", crudos: ["Rechazo"] },
    ]);
  });

  test("respeta lo ya declarado y no duplica lo confirmado", () => {
    const res = declaracionesConDetectados(
      [{ familia: "sin_contacto", color: "#123456", crudos: ["Apagado"] }],
      [
        { crudo: "Apagado", value: 79, familia: "sin_contacto", confirmado: true },
        { crudo: "No contesta", value: 205, familia: "sin_contacto", confirmado: false },
      ],
    );
    expect(res).toEqual([{ familia: "sin_contacto", color: "#123456", crudos: ["Apagado", "No contesta"] }]);
  });
});
