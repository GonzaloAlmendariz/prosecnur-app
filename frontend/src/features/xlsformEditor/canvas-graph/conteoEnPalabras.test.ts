// Etiqueta de una flecha del Mapa: un conteo de marcadas en palabras. Mata: "count-selected(P2) > 0" en pantalla.
import { describe, expect, it } from "vitest";
import { conteoEnPalabras } from "./conteoEnPalabras";

describe("conteo de marcadas en palabras", () => {
  it("dice el conteo con la referencia corta", () => {
    expect(conteoEnPalabras("count-selected(P2) > 0")).toBe("P2: marcó al menos una");
    expect(conteoEnPalabras("count-selected(P2) > 1")).toBe("P2: marcó más de 1");
    expect(conteoEnPalabras("count-selected(P4) = 0 y P1 = Sí")).toBe("P4: no marcó ninguna y P1 = Sí");
  });

  it("lo que no es un conteo queda igual", () => {
    expect(conteoEnPalabras("P1 = Sí")).toBe("P1 = Sí");
  });
});
