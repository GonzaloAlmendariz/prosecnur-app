import { describe, expect, it } from "vitest";
import { conRotuloDeOtrasRespuestas, ETIQUETA_OTRAS_RESPUESTAS, rotuloDeOtrasRespuestas } from "./otrasRespuestas";
import { normalizarResultado } from "./normalizar";

describe("rótulo de la agrupación residual", () => {
  it("la etiqueta guardada \"Otros\" o vacía se dibuja \"Otras respuestas\"; una escrita a mano se respeta", () => {
    expect(rotuloDeOtrasRespuestas("Otros")).toBe(ETIQUETA_OTRAS_RESPUESTAS);
    expect(rotuloDeOtrasRespuestas(" otros ")).toBe("Otras respuestas");
    expect(rotuloDeOtrasRespuestas("")).toBe("Otras respuestas");
    expect(rotuloDeOtrasRespuestas(null)).toBe("Otras respuestas");
    expect(rotuloDeOtrasRespuestas("Resto de menciones")).toBe("Resto de menciones");
  });

  it("solo cambia la agrupación _otros: una opción del instrumento que se llama \"Otro\" u \"Otros\" no se toca", () => {
    const opcion = { codigo: "7", etiqueta: "Otros" };
    expect(conRotuloDeOtrasRespuestas(opcion)).toBe(opcion);
    expect(conRotuloDeOtrasRespuestas({ codigo: "_otros", etiqueta: "Otros" }).etiqueta).toBe("Otras respuestas");
  });

  it("el resultado normalizado trae la agrupación con el rótulo nuevo y la opción \"Otros\" con el suyo", () => {
    const celda = (codigo: string, etiqueta: string) => ({ codigo, etiqueta, segmento_codigo: null, segmento_etiqueta: null, valor: 0.1, n: 10, denominador: 100, estado: "publicable" });
    const r = normalizarResultado({ medida: "frecuencia", variables: ["P1"], cruce: null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, avisos: [], base: 100, celdas: [celda("1", "Sí"), celda("7", "Otros")], grupos: [{ ...celda("_otros", "Otros"), codigos: ["1", "7"] }] })!;
    expect(r.celdas.map((c) => c.etiqueta)).toEqual(["Sí", "Otros"]);
    expect(r.grupos.map((c) => c.etiqueta)).toEqual(["Otras respuestas"]);
  });
});
