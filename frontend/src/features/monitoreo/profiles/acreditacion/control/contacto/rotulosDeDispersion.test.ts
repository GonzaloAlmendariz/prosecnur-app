import { describe, expect, it } from "vitest";
import { repartirRotulos } from "./rotulosDeDispersion";

const MEDIDAS = { piso: 200, paso: 14 };

describe("repartirRotulos", () => {
  it("deja cada rótulo junto a su punto cuando hay espacio", () => {
    expect(repartirRotulos([40, 90, 150], MEDIDAS)).toEqual([40, 90, 150]);
  });

  it("con varios puntos cerca de 0 % ninguno pasa del eje ni se pisa con otro", () => {
    const lineas = repartirRotulos([185, 192, 193, 195], MEDIDAS);
    expect(Math.max(...lineas)).toBe(200);
    lineas.slice(1).forEach((linea, i) => expect(linea - lineas[i]).toBeGreaterThanOrEqual(14));
  });

  it("subir el grupo del pie empuja también a los de arriba que estorban", () => {
    expect(repartirRotulos([170, 195, 196], MEDIDAS)).toEqual([170, 186, 200]);
    expect(repartirRotulos([180, 195, 196], MEDIDAS)).toEqual([172, 186, 200]);
  });

  it("sin puntos no devuelve líneas", () => {
    expect(repartirRotulos([], MEDIDAS)).toEqual([]);
  });
});
