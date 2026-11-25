import { describe, expect, it } from "vitest";
import { destinoDeTecla, nombreDelRecorrido, textoDeEscenas } from "./recorridos";

describe("envoltura del tablero", () => {
  it("las pestañas de página se recorren con las flechas en círculo, Inicio y Fin; otra tecla no mueve", () => {
    expect(destinoDeTecla("ArrowRight", 0, 3)).toBe(1);
    expect(destinoDeTecla("ArrowRight", 2, 3)).toBe(0);
    expect(destinoDeTecla("ArrowLeft", 0, 3)).toBe(2);
    expect(destinoDeTecla("Home", 2, 3)).toBe(0);
    expect(destinoDeTecla("End", 0, 3)).toBe(2);
    expect(destinoDeTecla("Enter", 0, 3)).toBeNull();
    expect(destinoDeTecla("ArrowRight", 0, 0)).toBeNull();
  });

  it("la entrada a los recorridos dice el nombre y las escenas con su número", () => {
    expect(textoDeEscenas(1)).toBe("1 escena");
    expect(textoDeEscenas(26)).toBe("26 escenas");
    expect(nombreDelRecorrido({ nombre: "  " })).toBe("Recorrido sin nombre");
  });
});
