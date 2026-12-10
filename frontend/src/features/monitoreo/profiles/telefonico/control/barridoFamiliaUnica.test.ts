// Una familia del barrido con un solo status del mismo nombre no repite la fila bajo su título.
import { describe, expect, it } from "vitest";
import { mismoNombre } from "./Barrido";

describe("status con el nombre de su familia", () => {
  it("compara sin tildes ni mayúsculas", () => {
    expect(mismoNombre("Efectiva", "Efectiva")).toBe(true);
    expect(mismoNombre(" efectiva ", "Efectiva")).toBe(true);
    expect(mismoNombre("Rechazo", "Rechazó")).toBe(true);
    expect(mismoNombre("No contesta", "Reintentable")).toBe(false);
    expect(mismoNombre("Efectiva", "")).toBe(false);
  });
});
