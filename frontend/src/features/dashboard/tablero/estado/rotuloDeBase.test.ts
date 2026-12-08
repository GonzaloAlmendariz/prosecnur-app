import { describe, expect, it } from "vitest";

import { ROTULO_BASE_DEL_ESTUDIO, rotuloVisibleDeBase } from "./useBases";

describe("rotuloVisibleDeBase", () => {
  it("la clave interna de la base sin estudio no llega a la pantalla", () => {
    // El inspector decía "default 612 casos": el motor devuelve la clave tal cual como rótulo.
    expect(rotuloVisibleDeBase("default", "default")).toBe(ROTULO_BASE_DEL_ESTUDIO);
    expect(rotuloVisibleDeBase("Default", "default")).toBe(ROTULO_BASE_DEL_ESTUDIO);
    expect(rotuloVisibleDeBase("Base", "default")).toBe(ROTULO_BASE_DEL_ESTUDIO);
  });

  it("un rótulo propio se respeta", () => {
    expect(rotuloVisibleDeBase("Estudiantes", "default")).toBe("Estudiantes");
    expect(rotuloVisibleDeBase("Hogares", "hogares")).toBe("Hogares");
  });
});
