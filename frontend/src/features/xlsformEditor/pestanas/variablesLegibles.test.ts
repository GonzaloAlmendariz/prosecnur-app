import { describe, expect, test } from "vitest";
import type { Pieza } from "../reglas/piezas";
import { citaDeEtiqueta, etiquetaPlana, textoLegible } from "./variablesLegibles";

const etq = (n: string) => ({ HH01: "Nombre del jefe", countryname: "" })[n] ?? "";

describe("variables en un solo formato", () => {
  test("`${x}` dentro de una etiqueta pasa a [etiqueta de x] o [código], como en la Estructura y en Probar", () => {
    expect(etiquetaPlana("3. ¿Cuál es el sexo de ${HH01}?", etq)).toBe("3. ¿Cuál es el sexo de [Nombre del jefe]?");
    expect(etiquetaPlana("**Vino a ${countryname}**", etq)).toBe("Vino a [countryname]");
  });

  test("las piezas se unen sin espacio antes de coma, punto ni paréntesis de cierre", () => {
    const piezas: Pieza[] = [
      { tipo: "texto", texto: "Si" },
      { tipo: "pregunta", name: "p1", etiqueta: "" },
      { tipo: "texto", texto: "es" },
      { tipo: "valor", texto: "1" },
      { tipo: "texto", texto: ", vale" },
      { tipo: "valor", texto: '"uno y dos"' },
      { tipo: "texto", texto: "." },
    ];
    expect(textoLegible(piezas, etq)).toBe('Si p1 es 1, vale "uno y dos".');
  });
});

describe("hallazgo 25: una frase no mezcla etiquetas y códigos", () => {
  test("una etiqueta larga se cita por su comienzo, no por su código", () => {
    const largo = "Sin contar el baño, la cocina ni los pasadizos, ¿cuántas habitaciones tiene la vivienda?";
    const etiquetas = (n: string) => ({ n_miembros: "¿Cuántas personas viven habitualmente en este hogar?", n_habitaciones: largo })[n] ?? "";
    const piezas: Pieza[] = [
      { tipo: "pregunta", name: "n_miembros", etiqueta: etiquetas("n_miembros") },
      { tipo: "texto", texto: "entre" },
      { tipo: "pregunta", name: "n_habitaciones", etiqueta: largo },
    ];
    const texto = textoLegible(piezas, etiquetas);
    expect(texto).not.toContain("n_habitaciones");
    expect(texto).toBe("¿Cuántas personas viven habitualmente en este hogar? entre Sin contar el baño, la cocina ni los pasadizos, ¿cuántas…");
  });

  test("el corte cae en una palabra y no deja signos colgando", () => {
    expect(citaDeEtiqueta("corta")).toBe("corta");
    expect(citaDeEtiqueta("a".repeat(80)).length).toBe(60);
  });
});
