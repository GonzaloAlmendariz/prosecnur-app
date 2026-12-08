/**
 * Mediana de una pregunta numérica (checklist del Dashboard, R23): el documento la admite como medida de un bloque y
 * de un ítem, el selector ofrece "Promedio" y "Mediana", la cifra se escribe con la escala de la media y el rótulo de
 * una cifra de la fila dice "<pregunta>, mediana".
 */
import { describe, expect, it } from "vitest";

import { celdaPorCodigo, vistaDeCelda } from "../bloques/Cifra";
import { causaDeMedidaSinSegmento } from "../bloques/causas";
import { rotuloDeItem } from "../bloques/FilaCifras";
import { conMediana, rotuloDeCifraDelMotor } from "../bloques/partes";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { adaptarAlTipo } from "./compatibles";
import {
  esMedidaNumerica,
  itemConMedidaNumerica,
  medidaDeBloqueNumerico,
  medidaNumericaElegida,
  OPCIONES_DE_MEDIDA_NUMERICA,
} from "./medidaNumerica";
import { MEDIDAS_QUE_COMPARAN_BASES, normalizarConsulta, normalizarResultado } from "./normalizar";
import { MEDIDAS, type ItemDeCifra } from "./tipos";

describe("la mediana en el documento", () => {
  it("es una medida del tablero y compara bases como la media", () => {
    expect(MEDIDAS).toContain("mediana");
    expect(MEDIDAS_QUE_COMPARAN_BASES).toContain("mediana");
  });

  it("normalizarConsulta la acepta en un bloque y en un ítem de la fila de cifras", () => {
    expect(normalizarConsulta({ medida: "mediana", variables: ["horas_estudio"] })?.medida).toBe("mediana");
    const q = normalizarConsulta({ medida: "conteo", variables: [], items: [{ id: "i1", medida: "mediana", variables: ["horas_estudio"], codigo: null }] });
    expect(q?.items[0]?.medida).toBe("mediana");
  });

  it("una medida fuera del catálogo sigue fallando con su causa", () => {
    expect(() => normalizarConsulta({ medida: "moda", variables: ["horas_estudio"] })).toThrow("La medida 'moda' no existe en el tablero.");
  });

  it("normalizarResultado conserva la medida y la escala de la media", () => {
    const r = normalizarResultado({
      medida: "mediana",
      variables: ["horas_estudio"],
      cruce: null,
      corte: [],
      ponderado: false,
      escala: "media",
      orden_filas: "cuestionario",
      proporciones_suman_uno: null,
      base: 212,
      avisos: [],
      celdas: [{ codigo: "mediana", etiqueta: "Mediana", segmento_codigo: null, segmento_etiqueta: null, valor: 12, n: 212, denominador: 212, estado: "publicable" }],
    });
    expect(r?.medida).toBe("mediana");
    expect(r?.escala).toBe("media");
  });
});

describe("selector de la cifra de una pregunta numérica", () => {
  it("ofrece Promedio y Mediana, en ese orden", () => {
    expect(OPCIONES_DE_MEDIDA_NUMERICA.map((o) => [o.value, o.label])).toEqual([
      ["media", "Promedio"],
      ["mediana", "Mediana"],
    ]);
    expect(esMedidaNumerica("mediana")).toBe(true);
    expect(esMedidaNumerica("promedio")).toBe(false);
  });

  it("un valor fuera de la lista falla con su causa en lugar de caer en la media", () => {
    expect(() => medidaNumericaElegida("moda")).toThrow("La cifra de una pregunta numérica es media o mediana; se recibió 'moda'.");
  });

  it("cambia la medida del ítem numérico y deja igual uno de opciones", () => {
    const numerico: ItemDeCifra = { id: "i1", medida: "media", variables: ["horas_estudio"], codigo: null };
    expect(itemConMedidaNumerica(numerico, "mediana")).toEqual({ ...numerico, medida: "mediana" });
    const deOpciones: ItemDeCifra = { id: "i2", medida: "frecuencia", variables: ["sexo"], codigo: "1" };
    expect(itemConMedidaNumerica(deOpciones, "mediana")).toBe(deOpciones);
    expect(medidaDeBloqueNumerico("media", "mediana")).toBe("mediana");
    expect(medidaDeBloqueNumerico("frecuencia", "mediana")).toBe("frecuencia");
  });

  it("al cambiar el tipo del bloque, la pregunta numérica conserva la mediana", () => {
    const b = bloqueDePrueba("cifra", { medida: "mediana", variables: ["horas_estudio"] });
    expect(adaptarAlTipo(b, "hallazgo", "numerica").consulta?.medida).toBe("mediana");
    expect(adaptarAlTipo(b, "histograma", "numerica").consulta?.medida).toBe("tramos");
  });
});

describe("la cifra y su rótulo", () => {
  it("la cifra de la mediana se escribe como la media: decimal y base de casos con respuesta", () => {
    const r = resultadoDePrueba("mediana", 212, [["mediana", "Mediana", 12, 212, "publicable"]]);
    const celda = celdaPorCodigo(r, null);
    expect(celda?.valor).toBe(12);
    const vista = vistaDeCelda(celda, r, 1, contextoDePrueba());
    expect(vista.tipo).toBe("cifra");
    if (vista.tipo === "cifra") {
      expect(vista.texto).toBe("12.0");
      expect(vista.unidad).toBe("");
      expect(vista.base).toBe("Base: 212 casos con respuesta");
    }
  });

  it("el rótulo de una cifra de la fila dice '<pregunta>, mediana'", () => {
    expect(conMediana("Horas de estudio")).toBe("Horas de estudio, mediana");
    expect(conMediana("¿Cuántas horas estudia?")).toBe("¿Cuántas horas estudia? (mediana)");
    expect(rotuloDeCifraDelMotor({ etiqueta: "Horas de estudio" }, "mediana")).toBe("Horas de estudio, mediana");
    expect(rotuloDeCifraDelMotor({ etiqueta: "Horas de estudio" }, "media")).toBe("Horas de estudio, promedio");
    const fila = bloqueDePrueba("fila_cifras", { medida: "conteo", variables: [] });
    const item: ItemDeCifra = { id: "i1", medida: "mediana", variables: ["horas_estudio"], codigo: null };
    expect(rotuloDeItem(fila, item, null, { horas_estudio: "Horas de estudio" })).toBe("Horas de estudio, mediana");
  });

  it("la causa de una mediana partida por grupos nombra la mediana", () => {
    expect(causaDeMedidaSinSegmento({ medida: "mediana" })).toBe("Una mediana no se parte por grupos en este bloque.");
  });
});
