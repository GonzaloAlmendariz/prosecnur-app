import { describe, expect, it } from "vitest";
import { cuentaDeFilas } from "./desplazamiento";

describe("cuántas filas tiene un bloque que se desplaza", () => {
  it("lo dice en llano, con el nombre de las filas de su tipo y en singular o plural", () => {
    expect(cuentaDeFilas("barras", 25)).toBe("25 opciones");
    expect(cuentaDeFilas("ranking", 1)).toBe("1 opción");
    expect(cuentaDeFilas("dona", 12)).toBe("12 opciones");
    expect(cuentaDeFilas("tabla", 25)).toBe("25 filas");
    expect(cuentaDeFilas("cruce", 9)).toBe("9 filas");
    expect(cuentaDeFilas("mapa_calor", 25)).toBe("25 filas");
    expect(cuentaDeFilas("radar", 25)).toBe("25 preguntas");
    expect(cuentaDeFilas("areas", 43)).toBe("43 áreas");
    expect(cuentaDeFilas("mapa_resultado", 1)).toBe("1 área");
  });

  it("un tipo sin filas, o sin filas contadas, no dice nada", () => {
    expect(cuentaDeFilas("texto", 3)).toBeNull();
    expect(cuentaDeFilas("cifra", 1)).toBeNull();
    expect(cuentaDeFilas("barras", 0)).toBeNull();
  });
});
