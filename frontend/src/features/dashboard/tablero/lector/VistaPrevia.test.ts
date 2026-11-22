import { describe, expect, it } from "vitest";
import { tableroVacio } from "../modelo/normalizar";
import type { FuenteDelTablero, Tablero } from "../modelo/tipos";
import { filtrosDeLaBarra } from "./VistaPrevia";

const fuente: FuenteDelTablero = {
  base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 1283, con_peso: 1283 }, ponderado: false, avisos: [],
  variables: [{
    variable: "sexo", etiqueta: "Sexo", tipo: "unica", opciones: [], sirve_como_corte: true, seccion: null, seccion_raiz: null,
    lista: null, ordinal: null, contexto: null, bateria: 1,
    categorias: [{ codigo: "1", etiqueta: "Hombre", n: 640, menos_del_minimo: false }, { codigo: "3", etiqueta: "Otros", n: 2, menos_del_minimo: true }],
  }],
};
const tablero = (t: Partial<Tablero>): Tablero => ({ ...tableroVacio(), cortes: { variables: ["sexo"], cruzar_dos: false, formas: {} }, ...t });

describe("barra de filtros del lector", () => {
  it("con la regla de partida una categoría chica se puede elegir", () => {
    expect(filtrosDeLaBarra(tablero({}), fuente)[0].categorias.map((c) => c.elegible)).toEqual([true, true]);
  });

  it("en modo estricto no", () => {
    expect(filtrosDeLaBarra(tablero({ proteccion: "estricta" }), fuente)[0].categorias.map((c) => c.elegible)).toEqual([true, false]);
  });
});
