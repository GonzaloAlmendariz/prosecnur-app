/**
 * Contrato de cifras de escala compartido con el PPT (api/tests/testthat/fixtures/contrato/cifras-escala.json): el
 * tablero y los recorridos escriben el mismo Top Two Box que la lámina (R3, D6). El espejo en R es
 * test-contrato-cifras-escala.R, que además fija el promedio de la lámina y del tablero (D7).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { resultadoDePrueba } from "./pruebaDeBloques";
import { dosMasAltas, nombreDeLaColumna, porcentajeEntero, topTwoBox } from "./topTwoBox";

type Caso = {
  id: string;
  opciones: { codigo: string; etiqueta: string; proporcion: number }[];
  suman: string[];
  columna: string;
  top_box: number;
};

const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../../../api/tests/testthat/fixtures/contrato/cifras-escala.json");
const { casos } = JSON.parse(readFileSync(FIXTURE, "utf8")) as { casos: Caso[] };

describe("contrato de cifras de escala con el PPT", () => {
  it.each(casos.map((c) => [c.id, c] as const))("%s", (_id, caso) => {
    const r = resultadoDePrueba("frecuencia", 1000, caso.opciones.map((o) => [o.codigo, o.etiqueta, o.proporcion, Math.round(o.proporcion * 1000), "publicable"]));
    expect(dosMasAltas(r.celdas).map((c) => c.etiqueta)).toEqual(caso.suman);
    expect(nombreDeLaColumna(r.celdas)).toBe(caso.columna);
    const v = topTwoBox(r.celdas);
    expect(v === null ? null : porcentajeEntero(v)).toBe(caso.top_box);
  });
});
