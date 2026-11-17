import { describe, expect, it } from "vitest";
import { insigniasDelModo } from "./barraTelefonica";
import { pctEntero } from "../../territorial/rotulos";

// 226/400 da 56.49999… en coma flotante si se divide antes de multiplicar: la barra decía 56 % y el Home 57 %.
describe("el avance redondea igual que el Home", () => {
  it("226 de 400 es 57 % en la barra del telefónico", () => {
    const insignias = insigniasDelModo({ ejeDeCuota: "Región", meta: 400, faltan: 174, efectivas: 226, porRevisar: null });
    const avance = insignias.avance;
    expect(typeof avance === "object" && avance !== null ? avance.valor : avance).toBe("57 %");
  });

  it("226 de 400 es 57 % en el territorial", () => {
    expect(pctEntero(226, 400)).toBe("57 %");
  });
});
