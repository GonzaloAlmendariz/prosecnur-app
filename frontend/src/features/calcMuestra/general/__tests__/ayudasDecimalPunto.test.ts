/**
 * L7 del loop de mejoras (2026-09-27): las ayudas escribían «0,05» mientras la
 * pantalla pinta «z = 1.96» y «±5.0%». es-PE usa punto decimal.
 */
import { describe, expect, it } from "vitest";

import { AYUDA_MARGEN_MEDIA } from "../modeloParametros";

describe("ayudas de parámetros", () => {
  it("el margen de una media se explica sin cifras", () => {
    // La unidad ya va dentro del campo.
    expect(AYUDA_MARGEN_MEDIA).not.toMatch(/\d/);
  });
});
