/**
 * "Preparando el cálculo" salía dos veces: en el chip de estado de la banda
 * (`chromeStatusForDesk`) y en `JobProgressBanner`, que se pinta siempre que
 * hay `busy`. El banner se queda (tiene progreso y cancelar); el chip no lo
 * repite.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const src = readFileSync(join(__dirname, "..", "CalcMuestraPage.tsx"), "utf8");

describe("una operación en curso se dice una vez", () => {
  it("el banner lleva la etiqueta de busy", () => {
    expect(src).toMatch(/\{busy && \(\s*<JobProgressBanner\s+label=\{busy\}/);
  });

  it("el chip de estado no recibe ni pinta busy", () => {
    const desde = src.indexOf("function chromeStatusForDesk");
    expect(desde).toBeGreaterThan(-1);
    const cuerpo = src.slice(desde, src.indexOf("\n}\n", desde));
    expect(cuerpo).not.toMatch(/\bbusy\b/);
  });
});
