/** El dato al señalar dice la celda tal como llegó: cifra, opción, grupo, base y, si viaja, la diferencia. */
import { describe, expect, it } from "vitest";
import type { Celda, Resultado } from "../modelo/tipos";
import { resultadoDePrueba } from "../bloques/pruebaDeBloques";
import { datoSenalado } from "./datoAlSenalar";
import { formatoPorcentaje } from "../modelo/formato";

const minimo = { suprimir: 5, insuficiente: 30 };
const r: Resultado = resultadoDePrueba("frecuencia", 1283, [["1", "Empleo formal", 0.426, 547, "publicable", 1283]]);
const celda = (extra: Partial<Celda> = {}): Celda => ({ ...r.celdas[0], ...extra });

describe("dato al señalar", () => {
  it("sin comparar: cifra, opción y la base", () => {
    expect(datoSenalado({ celda: celda(), resultado: r, comparado: false, bloque: "b" }, minimo)).toEqual({ cifra: formatoPorcentaje(0.426, 1), opcion: "Empleo formal", grupo: "Base: 1,283 casos", proteccion: null, diferencia: null });
  });

  it("comparado: el grupo con su base y, solo si el motor la envió, la diferencia frente al total", () => {
    const g = celda({ segmento_codigo: "2", segmento_etiqueta: "Mujer", denominador: 655, valor: 0.38 });
    expect(datoSenalado({ celda: g, resultado: r, comparado: true, bloque: "b" }, minimo)).toMatchObject({ cifra: formatoPorcentaje(0.38, 1), grupo: "Mujer, 655 casos", diferencia: null });
    const conDif = { ...g, diferencia: -0.046 };
    expect(datoSenalado({ celda: conDif, resultado: r, comparado: true, bloque: "b" }, minimo)?.diferencia).toBe("−4.6 puntos frente al total");
  });

  it("el total de un comparado se llama Total", () => {
    expect(datoSenalado({ celda: celda(), resultado: r, comparado: true, bloque: "b" }, minimo)?.grupo).toBe("Total, 1,283 casos");
  });

  it("un grupo con menos casos que el mínimo lleva su marca; una celda sin cifra dice su causa y no inventa una", () => {
    const chica = celda({ segmento_codigo: "3", segmento_etiqueta: "Otro", denominador: 22, valor: 0.5 });
    expect(datoSenalado({ celda: chica, resultado: r, comparado: true, bloque: "b" }, minimo)?.proteccion).toBe("Base pequeña");
    const oculta = celda({ estado: "suprimida", valor: null, n: null, denominador: null });
    const d = datoSenalado({ celda: oculta, resultado: r, comparado: false, bloque: "b" }, minimo);
    expect(d?.cifra).toBeNull();
    expect(d?.proteccion).toBeTruthy();
  });
});

describe("la opción de una celda de cruce", () => {
  it("se dice sin el grupo, que va en su línea", () => {
    const c: Celda = { ...r.celdas[0], etiqueta: "Empleo formal, Mujer", segmento_codigo: "2", segmento_etiqueta: "Mujer", denominador: 648, valor: 0.448 };
    const d = datoSenalado({ celda: c, resultado: r, comparado: true, bloque: "b" }, minimo);
    expect(d?.opcion).toBe("Empleo formal");
    expect(d?.grupo).toBe("Mujer, 648 casos");
  });

  it("tampoco cuando el grupo va delante (las apiladas por grupo)", () => {
    const c: Celda = { ...r.celdas[0], etiqueta: "Villa Aurora, Empleo formal", segmento_codigo: "1", segmento_etiqueta: "Villa Aurora", denominador: 216, valor: 0.403 };
    const d = datoSenalado({ celda: c, resultado: r, comparado: true, bloque: "b" }, minimo);
    expect(d?.opcion).toBe("Empleo formal");
    expect(d?.grupo).toBe("Villa Aurora, 216 casos");
    // Una opción que empieza como otro grupo no se recorta.
    const otra: Celda = { ...c, etiqueta: "Villa Aurora Norte, Empleo formal" };
    expect(datoSenalado({ celda: otra, resultado: r, comparado: true, bloque: "b" }, minimo)?.opcion).toBe("Villa Aurora Norte, Empleo formal");
  });
});
