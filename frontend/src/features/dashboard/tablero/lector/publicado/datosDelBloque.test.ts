import { describe, expect, it } from "vitest";
import type { Celda, Resultado } from "../../modelo/tipos";
import { csvDelResultado, nombreDeLosDatos, tieneDatos } from "./datosDelBloque";
import { leerPermisos } from "./permisosDelLector";

const celda = (p: Partial<Celda>): Celda => ({
  codigo: "1",
  etiqueta: "Mañana",
  segmento_codigo: null,
  segmento_etiqueta: null,
  valor: 0.466,
  n: 285,
  denominador: 612,
  estado: "publicable",
  estado_crudo: null,
  valor_total: null,
  diferencia: null,
  ...p,
});

const resultado = (celdas: Celda[], extra: Partial<Resultado> = {}): Resultado =>
  ({
    medida: "frecuencia",
    variables: ["turno"],
    cruce: null,
    corte: [],
    ponderado: false,
    escala: "proporcion",
    orden_filas: "cuestionario",
    proporciones_suman_uno: true,
    base: 612,
    avisos: [],
    celdas,
    partes: [],
    grupos: [],
    total: null,
    codigos: [],
    ...extra,
  }) as Resultado;

const filas = (csv: string) => csv.replace(/^﻿/, "").trim().split("\r\n");

describe("datos del bloque en CSV", () => {
  it("título, pie, cabecera y una fila por opción, con el porcentaje de 0 a 100", () => {
    const r = resultado([celda({}), celda({ codigo: "3", etiqueta: "Noche", valor: 0.204, n: 125 })]);
    const csv = csvDelResultado(r, { titulo: "Turno en que estudia", pie: ["Base: 612 casos."] });
    expect(csv.startsWith("﻿")).toBe(true);
    expect(filas(csv)).toEqual([
      "Turno en que estudia",
      "Base: 612 casos.",
      "",
      "Pregunta,Opción,Medida,Valor,Casos,Base",
      "Turno en que estudia,Mañana,Porcentaje,46.6,285,612",
      "Turno en que estudia,Noche,Porcentaje,20.4,125,612",
    ]);
  });

  it("una celda oculta por protección no lleva número ni base, y lo dice en Estado", () => {
    const r = resultado([celda({}), celda({ etiqueta: "Prefiero no responder", estado: "suprimida", valor: null, n: null, denominador: null })]);
    const ultima = filas(csvDelResultado(r, { titulo: "Sexo", pie: [] })).at(-1);
    expect(ultima).toBe("Sexo,Prefiero no responder,Porcentaje,,,,Oculta por protección");
  });

  it("un cruce lleva la columna Grupo y comparar con el total suma sus dos columnas", () => {
    const r = resultado([celda({ segmento_etiqueta: "Mujer", valor_total: 0.466, diferencia: 0.012, valor: 0.478 })]);
    const [cabecera, fila] = filas(csvDelResultado(r, { titulo: "Turno, por sexo", pie: [] })).slice(2);
    expect(cabecera).toBe("Pregunta,Grupo,Opción,Medida,Valor,Casos,Base,Total del estudio,Diferencia");
    expect(fila).toBe('"Turno, por sexo",Mujer,Mañana,Porcentaje,47.8,285,612,46.6,1.2');
  });

  it("un promedio va con dos decimales", () => {
    const r = resultado([celda({ etiqueta: "Horas", valor: 13.9, n: 612 })], { escala: "media" });
    expect(filas(csvDelResultado(r, { titulo: "Horas de estudio", pie: [] })).at(-1)).toBe("Horas de estudio,Horas,Promedio,13.90,612,612");
  });

  it("sin celdas o en la ficha técnica no hay datos que bajar", () => {
    expect(tieneDatos(resultado([]))).toBe(false);
    expect(tieneDatos(resultado([celda({})], { escala: "ficha" }))).toBe(false);
    expect(tieneDatos(null)).toBe(false);
    expect(tieneDatos(resultado([celda({})]))).toBe(true);
  });

  it("el nombre del archivo sale del título, sin tildes, con .csv", () => {
    expect(nombreDeLosDatos("Turno en que estudia")).toBe("turno-en-que-estudia.csv");
    expect(nombreDeLosDatos("Región de procedencia")).toBe("region-de-procedencia.csv");
  });

  it("el permiso viene encendido de partida y el analista puede apagarlo", () => {
    expect(leerPermisos({}).datos).toBe(true);
    expect(leerPermisos({ lector: { datos: false } }).datos).toBe(false);
  });
});

describe("columnas que el motor no entrega", () => {
  it("sin casos ni base publicados, la hoja no trae esas columnas vacías", () => {
    const r = resultado([celda({ n: null, denominador: null })]);
    expect(filas(csvDelResultado(r, { titulo: "Sexo", pie: [] })).slice(2)).toEqual(["Pregunta,Opción,Medida,Valor", "Sexo,Mañana,Porcentaje,46.6"]);
  });
});
