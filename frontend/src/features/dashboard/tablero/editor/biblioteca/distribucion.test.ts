/** La distribución de una pregunta en su tarjeta: solo con las cifras que publica el motor. */
import { describe, expect, it } from "vitest";

import { resultadoDePrueba } from "../../bloques/pruebaDeBloques";
import { ESPACIO_PORCENTAJE } from "../../modelo/formato";
import { distribucionDe, textoDeDistribucion, tieneDistribucion, TOPE_DE_COLUMNAS } from "./distribucion";

describe("distribución de una pregunta", () => {
  it("una opción: una tira con un tramo por opción publicada, en el orden del cuestionario", () => {
    const r = resultadoDePrueba("frecuencia", 1283, [["1", "Hombre", 0.499, 640, "publicable"], ["2", "Mujer", 0.5, 641, "publicable"], ["3", "Otros", null, null, "suprimida"]]);
    const d = distribucionDe("unica", r);
    expect(d?.forma).toBe("tira");
    expect(d?.tramos.map((t) => t.etiqueta)).toEqual(["Hombre", "Mujer"]);
    expect(d?.resto).toBe(0);
    expect(textoDeDistribucion(d!)).toBe(`Opción más elegida: Mujer, 50.0${ESPACIO_PORCENTAJE}%`);
  });

  it("lo que el estudio no publica queda como resto de la tira, sin cifra", () => {
    const r = resultadoDePrueba("frecuencia", 200, [["1", "Sí", 0.6, 120, "publicable"], ["2", "No", null, null, "suprimida"]]);
    expect(distribucionDe("escala", r)?.resto).toBeCloseTo(0.4);
  });

  it("varias opciones: columnas de mayor a menor, con tope", () => {
    const celdas = Array.from({ length: 12 }, (_, i): [string, string, number, number, "publicable"] => [String(i), `Opción ${i}`, (i + 1) / 20, i + 1, "publicable"]);
    const d = distribucionDe("multiple", resultadoDePrueba("multiple", 500, celdas));
    expect(d?.forma).toBe("columnas");
    expect(d?.tramos).toHaveLength(TOPE_DE_COLUMNAS);
    expect(d?.tramos[0].valor).toBeCloseTo(0.6);
    expect(d?.tramos.map((t) => t.valor)).toEqual([...d!.tramos.map((t) => t.valor)].sort((a, b) => b - a));
  });

  it("sin cifras publicables no hay distribución: nunca se dibuja una que no existe", () => {
    expect(distribucionDe("unica", null)).toBeNull();
    expect(distribucionDe("unica", resultadoDePrueba("frecuencia", null, [["1", "Sí", null, null, "suprimida"]]))).toBeNull();
    expect(distribucionDe("unica", resultadoDePrueba("frecuencia", 40, [["1", "Sí", null, null, "suprimida"]]))).toBeNull();
  });

  it("una pregunta numérica no tiene opciones que repartir", () => {
    expect(tieneDistribucion("numerica")).toBe(false);
    expect(distribucionDe("numerica", resultadoDePrueba("media", 100, [["m", "Promedio", 34.2, 100, "publicable"]]))).toBeNull();
  });
});
