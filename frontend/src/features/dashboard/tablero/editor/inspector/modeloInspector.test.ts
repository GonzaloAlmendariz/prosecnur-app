import { describe, expect, it } from "vitest";
import { bloqueDePrueba } from "../../bloques/pruebaDeBloques";
import type { VariableDeFuente } from "../../modelo/tipos";
import { consultaConPregunta, idDeItem, itemNuevo, perfilDelBloque, porNombre } from "./modeloInspector";

const v = (variable: string, tipo: VariableDeFuente["tipo"], opciones: string[] = ["1", "2"]): VariableDeFuente => ({
  variable, etiqueta: variable, tipo, opciones: opciones.map((codigo) => ({ codigo, etiqueta: codigo })), sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista: null, ordinal: null, contexto: null, bateria: 1,
});
const fuente = porNombre([v("E2", "unica"), v("A1", "escala"), v("D1", "multiple"), v("edad", "numerica", [])]);

describe("modelo del inspector", () => {
  it("el perfil sale de la primera pregunta y del número de preguntas", () => {
    expect(perfilDelBloque(bloqueDePrueba("escala", { variables: ["A1", "A1"] }), fuente, null)).toEqual({ tipo: "escala", preguntas: 2, esTerritorial: false });
    expect(perfilDelBloque(bloqueDePrueba("barras", { variables: ["E2"] }), fuente, { variable: "E2", nivel: "distrito", ambitos: [] })?.esTerritorial).toBe(true);
    expect(perfilDelBloque(bloqueDePrueba("barras", { variables: [] }), fuente, null)).toBeNull();
    expect(perfilDelBloque(bloqueDePrueba("barras", { variables: ["desconocida"] }), fuente, null)).toBeNull();
  });

  it("un bloque sin pregunta toma la consulta de la que se elige", () => {
    const vacio = { ...bloqueDePrueba("ranking"), consulta: null };
    expect(consultaConPregunta(vacio, fuente.get("D1")!)).toMatchObject({ medida: "multiple", variables: ["D1"], cortes: true });
  });

  it("las cifras nuevas no repiten id y eligen la medida por tipo de pregunta", () => {
    expect(idDeItem([{ id: "i_1", medida: "conteo", variables: [], codigo: null }, { id: "i_2", medida: "conteo", variables: [], codigo: null }])).toBe("i_3");
    expect(itemNuevo([], null)).toEqual({ id: "i_1", medida: "conteo", variables: [], codigo: null });
    expect(itemNuevo([], fuente.get("E2")!)).toMatchObject({ medida: "frecuencia", codigo: "1" });
    expect(itemNuevo([], fuente.get("edad")!)).toMatchObject({ medida: "media", codigo: null });
  });
});
