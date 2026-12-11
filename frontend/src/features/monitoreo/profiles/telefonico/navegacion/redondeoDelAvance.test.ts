import { describe, expect, it } from "vitest";
import { insigniasDelModo } from "./barraTelefonica";
import { porcentajeDelAvance } from "../../../../../lib/porcentajeDelAvance";

// 226/400 da 56.49999… en coma flotante si se divide antes de multiplicar. Con un decimal (T8) la barra,
// Avance y el Home publican la misma cifra: 56.5 %.
describe("el avance lleva un decimal, igual que el Home", () => {
  it("226 de 400 es 56.5 % en la barra del telefónico", () => {
    const insignias = insigniasDelModo({ ejeDeCuota: "Región", meta: 400, faltan: 174, efectivas: 226, porRevisar: null });
    const avance = insignias.avance;
    expect(typeof avance === "object" && avance !== null ? avance.valor : avance).toBe("56.5 %");
  });

  it("el helper común da la misma cifra", () => {
    expect(porcentajeDelAvance(226, 400)).toBe("56.5 %");
    expect(porcentajeDelAvance(0, 400)).toBe("0.0 %");
    expect(porcentajeDelAvance(5, 0)).toBeNull();
  });
});
