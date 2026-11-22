import { describe, expect, it } from "vitest";
import { destinoDeTecla } from "./PestanasDelVisor";

describe("teclado de las pestañas de página del visor", () => {
  it("flechas en círculo, Inicio y Fin; otra tecla no mueve", () => {
    expect(destinoDeTecla("ArrowRight", 0, 3)).toBe(1);
    expect(destinoDeTecla("ArrowRight", 2, 3)).toBe(0);
    expect(destinoDeTecla("ArrowLeft", 0, 3)).toBe(2);
    expect(destinoDeTecla("Home", 2, 3)).toBe(0);
    expect(destinoDeTecla("End", 0, 3)).toBe(2);
    expect(destinoDeTecla("Enter", 0, 3)).toBeNull();
  });
});
