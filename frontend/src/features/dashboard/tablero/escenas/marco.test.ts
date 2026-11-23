/**
 * Textos del marco de la escena: la base del pie (una, varias o el rango) con la marca de base pequeña que publica
 * el motor, las fichas del estado y el titular por escalones.
 */
import { describe, expect, it } from "vitest";

import { fichasDelEstado, tamanoDelTitular, textoDeBaseDeEscena } from "./marco";
import type { Escena } from "../modelo/tipos";

describe("base del pie", () => {
  it("una sola base compartida, varias por bloque o el rango con más de tres", () => {
    expect(textoDeBaseDeEscena([])).toBeNull();
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 1283 }, { nombre: "Edad", base: 1283 }])).toBe("Base: 1,283 casos.");
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 900 }, { nombre: "Edad", base: 850 }])).toBe("Base: Sexo 900, Edad 850 casos.");
    const cuatro = [900, 850, 700, 1200].map((base, i) => ({ nombre: `B${i}`, base }));
    expect(textoDeBaseDeEscena(cuatro)).toBe("Base: de 700 a 1,200 casos, según el gráfico.");
  });

  it("la marca de base pequeña del motor: una sola base se dice como base pequeña; varias nombran los bloques", () => {
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 22, pequena: true }])).toBe("Base pequeña: 22 casos.");
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 22, pequena: true }, { nombre: "Edad", base: 300 }])).toBe("Base: Sexo 22, Edad 300 casos. Base pequeña en Sexo.");
    // Sin la marca no se dice, aunque la cifra sea chica: el umbral es del motor.
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 22 }])).toBe("Base: 22 casos.");
  });
});

describe("marco", () => {
  it("fichas del estado: filtros y comparar por", () => {
    const e = { clase: null, estado: { filtro: [{ variable: "sexo", codigo: "2" }], resaltada: null, comparar: "nivel" } } as Pick<Escena, "clase" | "estado">;
    expect(fichasDelEstado(e as Escena, (f) => `Sexo: ${f.codigo === "2" ? "Mujer" : "Hombre"}`, () => "Nivel educativo")).toEqual(["Sexo: Mujer", "Comparado por nivel educativo"]);
  });

  it("el titular baja por escalones hasta caber en dos líneas; si ni el menor cabe, null", () => {
    expect(tamanoDelTitular((t) => t <= 34)).toBe(34);
    expect(tamanoDelTitular(() => false)).toBeNull();
  });
});
