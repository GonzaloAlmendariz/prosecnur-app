/**
 * Textos del marco de la escena: la base del pie (una, varias o el rango) con la marca de base pequeña que publica
 * el motor, las fichas del estado y el titular por escalones.
 */
import { describe, expect, it } from "vitest";

import { baseDelResultado, fichasDelEstado, LARGO_DE_LA_FICHA, nombreEnLaFicha, tamanoDelTitular, textoDeBaseDeEscena } from "./marco";
import type { Escena } from "../modelo/tipos";

describe("base del pie", () => {
  it("una sola base compartida va una vez en el pie; si difieren, cada gráfico la dice en el suyo y el de la escena no la repite", () => {
    expect(textoDeBaseDeEscena([])).toBeNull();
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 1283 }, { nombre: "Edad", base: 1283 }])).toBe("Base: 1,283 casos.");
    // Con filtro, dos gráficos con bases distintas: cada uno en su pie; el de la escena calla (antes la leía tres veces).
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 900 }, { nombre: "Edad", base: 850 }])).toBeNull();
    const cuatro = [900, 850, 700, 1200].map((base, i) => ({ nombre: `B${i}`, base }));
    expect(textoDeBaseDeEscena(cuatro)).toBeNull();
  });

  it("si difieren, el pie de la escena nombra solo las bases de las entradas sin pie propio (en forma de cifra)", () => {
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 900, enSuPie: false }, { nombre: "Edad", base: 850 }])).toBe("Base: Sexo 900 casos.");
    const sinPie = [900, 850, 700, 1200].map((base, i) => ({ nombre: `B${i}`, base, enSuPie: false }));
    expect(textoDeBaseDeEscena(sinPie)).toBe("Base: de 700 a 1,200 casos, según el gráfico.");
  });

  it("la marca de base pequeña del motor: una sola base se dice como base pequeña; varias nombran los bloques", () => {
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 22, pequena: true }])).toBe("Base pequeña: 22 casos.");
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 22, pequena: true, enSuPie: false }, { nombre: "Edad", base: 300, enSuPie: false }])).toBe("Base: Sexo 22, Edad 300 casos. Base pequeña en Sexo.");
    // Sin la marca no se dice, aunque la cifra sea chica: el umbral es del motor.
    expect(textoDeBaseDeEscena([{ nombre: "Sexo", base: 22 }])).toBe("Base: 22 casos.");
  });
});

describe("marco", () => {
  it("fichas del estado: filtros y comparar por", () => {
    const e = { clase: null, estado: { filtro: [{ variable: "sexo", codigo: "2" }], resaltada: null, comparar: "nivel", diferencias: null } } as Pick<Escena, "clase" | "estado">;
    expect(fichasDelEstado(e as Escena, (f) => `Sexo: ${f.codigo === "2" ? "Mujer" : "Hombre"}`, () => "Nivel educativo")).toEqual(["Sexo: Mujer", "Comparado por: Nivel educativo"]);
  });

  it("la ficha de comparar se lee bien con cualquier nombre: con su mayúscula, sus signos y recortada por palabras", () => {
    const e = { clase: null, estado: { filtro: [], resaltada: null, comparar: "x", diferencias: null } } as Pick<Escena, "clase" | "estado">;
    const ficha = (nombre: string) => fichasDelEstado(e as Escena, () => "", () => nombre)[0];
    // Antes: "Comparado por por favor confirmar".
    expect(ficha("Por favor confirmar")).toBe("Comparado por: Por favor confirmar");
    expect(ficha("¿Cuál es su sexo?")).toBe("Comparado por: ¿Cuál es su sexo?");
    const largo = "En comparación con el año pasado, ¿cree que los mensajes negativos sobre personas refugiadas han aumentado?";
    const corto = nombreEnLaFicha(largo);
    expect(corto.length).toBeLessThanOrEqual(LARGO_DE_LA_FICHA);
    expect(largo.replace(/[¿?]/g, "").startsWith(corto)).toBe(true);
    expect(corto).not.toMatch(/[¿?]|\s(de|que|el|la|los|y)$/);
    expect(ficha(largo)).toBe(`Comparado por: ${corto}`);
  });

  it("el titular baja por escalones hasta caber en dos líneas; si ni el menor cabe, null", () => {
    expect(tamanoDelTitular((t) => t <= 34)).toBe(34);
    expect(tamanoDelTitular(() => false)).toBeNull();
  });
});

describe("base de un gráfico de varias preguntas", () => {
  const con = (base: number | null, partes: (number | null)[]) => baseDelResultado({ base, partes: partes.map((b) => ({ resultado: { base: b } })) } as unknown as Parameters<typeof baseDelResultado>[0]);

  it("es la suya o, sin ella, la que comparten sus preguntas", () => {
    expect(con(612, [])).toBe(612);
    expect(con(null, [612, 612])).toBe(612);
    expect(con(null, [612, 590])).toBeNull();
    expect(con(null, [])).toBeNull();
  });
});
