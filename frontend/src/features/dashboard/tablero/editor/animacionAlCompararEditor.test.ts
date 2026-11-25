/**
 * El selector "Animación al comparar" del formato del tablero (`Temas.tsx`): tres opciones con su rótulo y el valor
 * guardado sin tilde; la de partida ("vuelo") no se escribe, porque ausente vale "vuelo" (contrato E3, 22.2).
 */
import { describe, expect, it } from "vitest";
import { animacionAlComparar } from "../modelo/normalizar";
import { ANIMACIONES_AL_COMPARAR, conAnimacionAlComparar } from "./Temas";

describe("animación al comparar en el formato del tablero", () => {
  it("ofrece Vuelo, División y Fundido, con el valor sin tilde", () => {
    expect(ANIMACIONES_AL_COMPARAR).toEqual([["vuelo", "Vuelo"], ["division", "División"], ["fundido", "Fundido"]]);
  });
  it("escribe la elegida y conserva el resto del tema; la de partida borra la clave", () => {
    const tema = { modo: "oscuro" };
    const conDivision = conAnimacionAlComparar(tema, "division");
    expect(conDivision).toEqual({ modo: "oscuro", animacion_comparar: "division" });
    expect(animacionAlComparar(conDivision)).toBe("division");
    expect(conAnimacionAlComparar(conDivision, "vuelo")).toEqual({ modo: "oscuro" });
    expect(animacionAlComparar(conAnimacionAlComparar(conDivision, "vuelo"))).toBe("vuelo");
  });
});
