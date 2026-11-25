/**
 * Datos del estudio para la portada de un recorrido (prueba con un estudio real, R5): el ámbito no se deduce del
 * territorio de una pregunta. Un tablero con el lugar de nacimiento por departamento decía "Ámbito: 25 departamentos"
 * en un estudio de una facultad.
 */
import { describe, expect, it } from "vitest";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import { datosDelEstudio } from "./datosDelEstudio";

const FICHA = {
  casos: 400, base: "default", base_datos: "default", rotulo_base: null, ponderado: false,
  ponderacion: { estado: "sin_config", modo: null, columna: null, n_efectivo: null, deff: null },
  tipo: "aulas", campo: { inicio: "2026-09-01", fin: "2026-09-20" }, universo: null, n_programado: null,
  margen_diseno: null, margen_logrado: null, confianza: null, minimo_casos: { suprimir: 5, insuficiente: 30 }, faltan: [], deducidos: [],
};

const lista = (): CargaDeBloque => {
  const resultado = normalizarResultado({ medida: "ficha", variables: [], cruce: null, corte: [], ponderado: false, escala: "ficha", orden_filas: "consulta", proporciones_suman_uno: null, base: 1, avisos: [], celdas: [], ficha: FICHA });
  return { estado: "listo", resultado };
};

describe("datos del estudio de la portada", () => {
  it("toma los casos de quien monta y el periodo de la ficha", () => {
    expect(datosDelEstudio(lista(), 412)).toEqual({ casos: 412, ambito: null, periodo: "Del 1 de septiembre de 2026 al 20 de septiembre de 2026" });
  });

  it("sin casos de quien monta, los de la ficha", () => {
    expect(datosDelEstudio(lista()).casos).toBe(400);
  });

  it("no afirma un ámbito que la ficha no declara, aunque el tablero tenga un territorio", () => {
    expect(datosDelEstudio(lista(), 400).ambito).toBeNull();
    expect(datosDelEstudio({ estado: "cargando" }, null)).toEqual({ casos: null, ambito: null, periodo: null });
  });
});
