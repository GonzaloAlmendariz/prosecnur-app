import { describe, expect, it } from "vitest";
import type { Grupo, RespuestaUnica } from "../../../api/codificacion";
import { distribucionDeRangos, escalonDeRango } from "./distribucionDeRangosModelo";

const resp = (texto: string, frecuencia: number): RespuestaUnica => ({ texto_normalizado: texto, texto, variantes: 1, frecuencia, uuids: [] });
const rango = (id: string, min: number, max: number): Grupo =>
  ({ id, codigo: id, etiqueta: `${min} a ${max}`, respuestas: [], regla: { tipo: "between", min, max } }) as unknown as Grupo;

describe("distribución de una numérica por rango", () => {
  it("ordena los valores, marca el rango de cada uno y deja sin rango lo que ninguno cubre", () => {
    const d = distribucionDeRangos([rango("1", 16, 19), rango("2", 20, 22)], [resp("21", 30), resp("16", 10), resp("35", 2), resp("19", 5)]);
    expect(d?.barras.map((b) => [b.valor, b.rango])).toEqual([[16, 0], [19, 0], [21, 1], [35, null]]);
    expect(d?.barras.find((b) => b.valor === 21)?.alto).toBe(1);
  });

  it("si dos rangos cubren un valor gana el de más arriba", () => {
    const d = distribucionDeRangos([rango("1", 10, 20), rango("2", 15, 30)], [resp("18", 1), resp("25", 1)]);
    expect(d?.barras.map((b) => b.rango)).toEqual([0, 1]);
  });

  it("los textos no numéricos no se dibujan y se cuentan aparte", () => {
    const d = distribucionDeRangos([], [resp("1", 1), resp("2", 1), resp("no sabe", 3)]);
    expect(d?.noNumericos).toBe(1);
    expect(d?.barras).toHaveLength(2);
  });

  it("con un solo valor no hay distribución que mostrar", () => {
    expect(distribucionDeRangos([], [resp("1", 4)])).toBeNull();
  });

  it("el escalón va de claro a oscuro según el orden de los rangos", () => {
    expect([0, 1, 2].map((i) => escalonDeRango(i, 3))).toEqual([1, 3, 5]);
    expect(escalonDeRango(0, 1)).toBe(4);
  });
});
