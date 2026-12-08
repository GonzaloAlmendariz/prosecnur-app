/**
 * R2 (prueba con un estudio real, 2026-11-24): el mapa de resultado ponía primero, al 100 %, áreas con 1 caso. Las de
 * base pequeña van después de las de base suficiente aunque el orden del motor diga otra cosa, y a igual cifra decide
 * el código del área, nunca su rótulo. La lámina de mapa no elige como dato un área de base pequeña.
 */

import { describe, expect, it } from "vitest";
import { datoDelMapa } from "../vista/maquetas/Mapa";
import type { AreaDelResultado, Resultado, TerritorioDelResultado } from "../modelo/tipos";
import { ordenDeLaLista } from "./mapaClases";

const area = (ubigeo: string, etiqueta: string, valor: number | null, base: number, chica = false, orden?: number): AreaDelResultado => ({
  codigo: `c${ubigeo}`,
  etiqueta,
  ubigeo,
  valor,
  n: null,
  base,
  estado: valor === null ? "sin_casos" : "publicable",
  base_pequena: chica,
  centro: null,
  ...(orden === undefined ? {} : { orden }),
});

const ter = (areas: AreaDelResultado[]): TerritorioDelResultado => ({
  variable: "REGION",
  nivel: "departamento",
  cifra: { tipo: "codigo", codigo: "1" },
  areas,
  sin_area: [],
  umbral: 30,
});

describe("orden de la lista del mapa de resultado (R2)", () => {
  it("un orden del motor que pone primero un área de base pequeña no se usa", () => {
    const areas = [area("21", "Puno", 1, 1, true, 1), area("04", "Arequipa", 0.6, 300, false, 2), area("08", "Cusco", 0.4, 120, false, 3)];
    expect(ordenDeLaLista(areas, "cifra", ter(areas), 30).map((a) => a.etiqueta)).toEqual(["Arequipa", "Cusco", "Puno"]);
  });

  it("un orden del motor que respeta los grupos se conserva", () => {
    const areas = [area("08", "Cusco", 0.4, 120, false, 2), area("04", "Arequipa", 0.6, 300, false, 1), area("21", "Puno", 1, 1, true, 3)];
    expect(ordenDeLaLista(areas, "cifra", ter(areas), 30).map((a) => a.etiqueta)).toEqual(["Arequipa", "Cusco", "Puno"]);
  });

  it("a igual cifra decide el código del área, no el rótulo", () => {
    // Por rótulo iría "Apurímac" antes que "Tacna"; por código, 23 (Tacna) va después de 03 (Apurímac) y 01 antes de los dos.
    const areas = [area("23", "Tacna", 0.2, 80), area("03", "Apurímac", 0.2, 80), area("01", "Zona sin nombre", 0.2, 80)];
    expect(ordenDeLaLista(areas, "cifra", ter(areas), 30).map((a) => a.ubigeo)).toEqual(["01", "03", "23"]);
    const alReves = [area("03", "Zeta", 0.2, 80), area("23", "Alfa", 0.2, 80)];
    expect(ordenDeLaLista(alReves, "cifra", ter(alReves), 30).map((a) => a.ubigeo)).toEqual(["03", "23"]);
  });
});

describe("dato de la lámina de mapa (R2)", () => {
  const resultado = (areas: AreaDelResultado[]): Resultado =>
    ({ medida: "frecuencia", base: 612, celdas: [], grupos: [], partes: [], corte: [], avisos: [], territorio: ter(areas) }) as unknown as Resultado;

  it("un área de base pequeña al 100 % no es el dato de la lámina", () => {
    const r = resultado([area("21", "Puno", 1, 1, true), area("04", "Arequipa", 0.6, 300)]);
    expect(datoDelMapa(r, false)?.texto).toBe("en Arequipa, el departamento con la cifra más alta");
  });

  it("si todas las áreas tienen base pequeña, la lámina no escribe dato", () => {
    expect(datoDelMapa(resultado([area("21", "Puno", 1, 1, true)]), false)).toBeNull();
  });
});
