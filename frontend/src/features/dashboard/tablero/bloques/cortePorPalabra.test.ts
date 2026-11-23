import { describe, expect, it } from "vitest";
import { mayorQueCabe, primerasPalabras } from "./cortePorPalabra";

describe("corte por palabra", () => {
  const palabras = "Considera que la atención recibida en el establecimiento durante la última visita".split(" ");

  it("deja palabras enteras con los puntos al final, sin un signo suelto antes de ellos", () => {
    expect(primerasPalabras(palabras, 3)).toBe("Considera que la…");
    expect(primerasPalabras(["Trabaja", "en", "empleo", "formal,", "o", "informal"], 4)).toBe("Trabaja en empleo formal…");
    expect(primerasPalabras(["Sexo:", "Hombre"], 1)).toBe("Sexo…");
  });

  it("busca el mayor número de palabras que cabe, con pocas mediciones", () => {
    let mediciones = 0;
    // Caben hasta siete palabras.
    const k = mayorQueCabe(palabras.length, (n) => {
      mediciones += 1;
      return n <= 7;
    });
    expect(k).toBe(7);
    expect(mediciones).toBeLessThanOrEqual(5);
    // Nunca devuelve todas (si cupieran todas no habría recorte) ni menos de una.
    expect(mayorQueCabe(palabras.length, () => true)).toBe(palabras.length - 1);
    expect(mayorQueCabe(palabras.length, () => false)).toBe(1);
    expect(mayorQueCabe(1, () => false)).toBe(1);
  });

  it("nunca corta a media palabra: cada palabra que deja es una de las originales", () => {
    for (let k = 1; k < palabras.length; k += 1) {
      const dejadas = primerasPalabras(palabras, k).replace(/…$/, "").split(" ");
      expect(dejadas).toEqual(palabras.slice(0, k));
    }
  });
});
