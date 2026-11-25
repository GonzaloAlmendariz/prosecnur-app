import { describe, expect, it } from "vitest";
import { AZULES, colorLibre, ESCALA } from "../../modelo/paletas";
import { degradadoDePartida, pintura, textoDelAlcance } from "./presentacion";

const lista = (nombre: string, n: number, escala: boolean) => ({
  lista: nombre, escala, opciones: Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `O${i + 1}` })),
});

describe("presentación de Colores por lista", () => {
  it("pinta con el token en la vista normal y con el hex simulado en las otras", () => {
    expect(pintura(AZULES[0], "normal")).toBe("var(--pulso-sig-capsula-texto)");
    expect(pintura(colorLibre("#BF3E26"), "normal")).toBe("var(--tb-color-libre, #bf3e26)");
    expect(pintura(AZULES[0], "grises")).toMatch(/^#([0-9a-f]{2})\1\1$/);
  });

  it("la frase del alcance cuenta las listas y dice su clase, con número y concordancia", () => {
    const listas = [lista("a", 5, true), lista("b", 5, true), lista("c", 4, true), lista("s", 2, false)];
    expect(textoDelAlcance(listas, listas[0], "lista")).toBeNull();
    expect(textoDelAlcance(listas, listas[0], "tipo")).toBe("Se aplica a 2 escalas de 5 puntos");
    expect(textoDelAlcance(listas, listas[0], "tablero")).toBe("Se aplica a 3 escalas");
    expect(textoDelAlcance(listas, listas[3], "tipo")).toBe("Se aplica a 1 lista sin orden de 2 opciones");
  });

  it("el degradado de partida va del primer color al último y pasa por el centro si los puntos son impares", () => {
    expect(degradadoDePartida(ESCALA.slice(1, 6))).toEqual({ desde: ESCALA[1].hex, medio: ESCALA[3].hex, hasta: ESCALA[5].hex });
    expect(degradadoDePartida(ESCALA.slice(1, 5)).medio).toBeNull();
  });
});
