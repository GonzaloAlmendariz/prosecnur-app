import { describe, expect, it } from "vitest";
import { cabenLasAgrupadas, formaComparada, formaDeLaEscena } from "./formaComparada";
import { ZONA } from "./reparto";

describe("forma de un gráfico comparado", () => {
  it("con cuatro grupos o más, cada opción es una fila del mapa de calor", () => {
    expect(formaComparada(6, 5, ZONA.h)).toBe("calor");
    expect(formaComparada(4, 2, ZONA.h)).toBe("calor");
  });

  it("con dos o tres grupos, barras agrupadas si caben a todo el alto", () => {
    expect(formaComparada(3, 5, ZONA.h)).toBe("agrupadas");
    expect(formaComparada(2, 6, ZONA.h)).toBe("agrupadas");
  });

  it("si las barras no caben en su lugar, pasa al mapa de calor y no deja opciones fuera", () => {
    // Una escena de dos gráficos uno sobre otro deja a cada uno la mitad del alto.
    const mitad = (ZONA.h - 26) / 2;
    expect(cabenLasAgrupadas(3, 3, mitad)).toBe(false);
    expect(formaComparada(3, 3, mitad)).toBe("calor");
    expect(formaComparada(3, 7, ZONA.h)).toBe("calor");
  });

  it("dos gráficos comparados en la misma escena toman la misma forma: si uno necesita el mapa de calor, los dos", () => {
    // Revisión en la app: comparar por nivel educativo dejaba barras a la izquierda y mapa a la derecha.
    expect(formaDeLaEscena(["agrupadas", "calor"])).toBe("calor");
    expect(formaDeLaEscena(["agrupadas", "agrupadas"])).toBe("agrupadas");
    expect(formaDeLaEscena([])).toBeNull();
  });
});
