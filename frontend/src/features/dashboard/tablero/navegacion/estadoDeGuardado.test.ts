import { describe, expect, test } from "vitest";
import { estadoEnLaBarra } from "./estadoDeGuardado";

describe("estado de guardado en la barra del tablero", () => {
  test("dice el conflicto y el error, que piden algo aquí", () => {
    expect(estadoEnLaBarra("conflicto")?.texto).toBe("El tablero cambió");
    expect(estadoEnLaBarra("error")?.texto).toBe("No se pudo guardar");
  });
  test("lo demás lo dice el indicador del proyecto", () => {
    for (const estado of ["guardado", "pendiente", "guardando"] as const) expect(estadoEnLaBarra(estado)).toBeNull();
  });
});
