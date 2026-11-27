/**
 * R3 y R4 (prueba con un estudio real, 2026-11-24): las partes de una escala o una batería y las cifras de una fila se
 * rotulaban con el nombre interno de la variable cuando el bloque no guardaba `aspecto.enunciados`. El motor entrega el
 * texto de cada parte en `etiqueta`; el nombre sale, en orden, del rótulo del documento, del enunciado guardado por el
 * analista, de esa etiqueta y, solo sin ninguno, del nombre interno. Un resultado sin `etiqueta` se sigue leyendo.
 */
import { describe, expect, it } from "vitest";

import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque } from "../modelo/tipos";
import { TONOS_CATEGORICOS, nombreDePregunta, rotuloDeCifraDelMotor, tonoCategorico } from "./partes";

const bloque = (aspecto: Bloque["aspecto"] = {}): Bloque => ({ id: "b1", tipo: "escala", posicion: { col: 0, fila: 0, ancho: 6, alto: 4 }, consulta: null, aspecto, interaccion: {} }) as Bloque;

const RESULTADO = {
  medida: "frecuencia",
  variables: ["P8_1"],
  cruce: null,
  corte: [],
  ponderado: false,
  escala: "proporcion",
  orden_filas: "cuestionario",
  proporciones_suman_uno: true,
  base: 400,
  avisos: [],
  celdas: [{ codigo: "1", etiqueta: "Nunca", segmento_codigo: null, segmento_etiqueta: null, valor: 0.2, n: 80, denominador: 400, estado: "publicable" }],
};

describe("etiqueta del motor en las partes", () => {
  it("normalizarResultado conserva la etiqueta de cada parte y sigue leyendo una parte sin ella", () => {
    const r = normalizarResultado({
      ...RESULTADO,
      celdas: [],
      base: null,
      partes: [
        { clave: "P8_1", etiqueta: "  Uso de la biblioteca  ", resultado: RESULTADO },
        { clave: "P8_2", resultado: { ...RESULTADO, variables: ["P8_2"] } },
        { clave: "P8_3", etiqueta: "   ", resultado: { ...RESULTADO, variables: ["P8_3"] } },
        { clave: "i1", etiqueta: "¿Cuál es su sexo?", etiqueta_opcion: " Mujer ", resultado: { ...RESULTADO, variables: ["E2"] } },
      ],
    });
    expect(r?.partes.map((p) => p.clave)).toEqual(["P8_1", "P8_2", "P8_3", "i1"]);
    expect(r?.partes[3]).toMatchObject({ etiqueta: "¿Cuál es su sexo?", etiqueta_opcion: "Mujer" });
    expect(r?.partes[0]).not.toHaveProperty("etiqueta_opcion");
    expect(r?.partes[0].etiqueta).toBe("Uso de la biblioteca");
    expect(r?.partes[1]).not.toHaveProperty("etiqueta");
    expect(r?.partes[2]).not.toHaveProperty("etiqueta");
  });

  it("el nombre usa la etiqueta del motor antes que el nombre interno", () => {
    expect(nombreDePregunta(bloque(), { clave: "P8_1", etiqueta: "Uso de la biblioteca" }, {})).toBe("Uso de la biblioteca");
  });

  it("el enunciado guardado por el analista y el rótulo del documento van antes que la etiqueta del motor", () => {
    const parte = { clave: "P8_1", etiqueta: "Uso de la biblioteca" };
    expect(nombreDePregunta(bloque({ enunciados: { P8_1: "Biblioteca central" } }), parte, {})).toBe("Biblioteca central");
    expect(nombreDePregunta(bloque({ enunciados: { P8_1: "Biblioteca central" } }), parte, { P8_1: "Biblioteca" })).toBe("Biblioteca");
  });

  it("la etiqueta del motor va antes que el enunciado de la fuente del editor", () => {
    expect(nombreDePregunta(bloque(), { clave: "P8_1", etiqueta: "Uso de la biblioteca" }, {}, () => "Enunciado de la fuente")).toBe("Uso de la biblioteca");
  });

  it("sin etiqueta (resultado de antes, o una parte vacía) se lee como siempre", () => {
    expect(nombreDePregunta(bloque(), { clave: "P8_2" }, {})).toBe("P8_2");
    expect(nombreDePregunta(bloque(), { clave: "P8_2", etiqueta: " " }, {}, () => "Enunciado de la fuente")).toBe("Enunciado de la fuente");
    expect(nombreDePregunta(bloque(), "P8_2", {})).toBe("P8_2");
  });

  it("la cifra de la fila se rotula con el texto del motor: pregunta y opción, o pregunta y promedio; nunca el código", () => {
    expect(rotuloDeCifraDelMotor({ etiqueta: "¿Cuál es su sexo?", etiqueta_opcion: "Mujer" }, "frecuencia")).toBe("¿Cuál es su sexo? Mujer");
    expect(rotuloDeCifraDelMotor({ etiqueta: "Confía en las normas.", etiqueta_opcion: "De acuerdo" }, "frecuencia")).toBe("Confía en las normas: De acuerdo");
    expect(rotuloDeCifraDelMotor({ etiqueta: "¿Cuál es su edad?" }, "media")).toBe("¿Cuál es su edad? (promedio)");
    expect(rotuloDeCifraDelMotor({ etiqueta: "Edad" }, "promedio")).toBe("Edad, promedio");
    expect(rotuloDeCifraDelMotor({ etiqueta: "Edad" }, "frecuencia")).toBe("Edad");
    // Sin etiqueta, quien llama rotula como siempre.
    expect(rotuloDeCifraDelMotor({}, "frecuencia")).toBeNull();
    expect(rotuloDeCifraDelMotor(undefined, "frecuencia")).toBeNull();
  });
});

describe("tonos de las opciones sin colores guardados", () => {
  // Manual de estética del tablero: dona, segmentos y líneas sin lista toman la categórica del tablero en su orden y,
  // pasadas seis, el gris residual; ningún celeste claro de la rampa de azules.
  it("van de --pulso-tablero-cat-1 a -6 y después el residual", () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 11].map((i) => TONOS_CATEGORICOS[tonoCategorico(i)])).toEqual([
      ...[1, 2, 3, 4, 5, 6].map((n) => `var(--pulso-tablero-cat-${n})`),
      "var(--pulso-tablero-cat-residual)",
      "var(--pulso-tablero-cat-residual)",
      "var(--pulso-tablero-cat-residual)",
    ]);
    expect(TONOS_CATEGORICOS.join(" ")).not.toMatch(/celeste|mapa-viv-1/);
  });
});
