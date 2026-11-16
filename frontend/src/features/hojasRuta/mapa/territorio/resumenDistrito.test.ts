import { describe, expect, it } from "vitest";
import type { PiezaManzana } from "../lienzo/piezas";
import {
  areaM2,
  filasPorZona,
  manzanasConMasViviendas,
  manzanasPorNse,
  mediana,
  resumenManzanas,
  resumenVias,
  resumenViviendas,
  rotuloManzana,
  rotuloNivel,
  rotuloZona,
  tramosViviendas,
} from "./resumenDistrito";

// Un cuadrado de `lado` metros con origen en (x, y).
const cuadro = (x: number, y: number, lado: number) => [[x, y, x + lado, y, x + lado, y + lado, x, y + lado, x, y]];
const mz = (id: string, zona: string, viviendas: number, nse: number, lado = 10): PiezaManzana => ({
  id, ubigeo: "040110", zona, viviendas, nse, anillos: cuadro(0, 0, lado), caja: [0, 0, lado, lado], centro: [lado / 2, lado / 2],
});

describe("resumen del distrito por capa", () => {
  it("rotula zonas y manzanas como se leen en campo", () => {
    expect(rotuloZona("00100")).toBe("001");
    expect(rotuloZona("00201")).toBe("002-01");
    expect(rotuloZona("")).toBe("");
    expect(rotuloManzana("04011000600013D", "00600")).toBe("013D");
    expect(rotuloManzana("04011000100001", "00100")).toBe("001");
  });

  it("mide el área con los huecos restados", () => {
    expect(areaM2(cuadro(0, 0, 10))).toBe(100);
    expect(areaM2([...cuadro(0, 0, 10), ...cuadro(2, 2, 2)])).toBe(96);
  });

  it("agrupa por zona censal con viviendas por NSE", () => {
    const filas = filasPorZona([mz("a", "00200", 10, 5), mz("b", "00100", 4, 2), mz("c", "00100", 0, 3), mz("d", "", 9, 2)]);
    expect(filas.map((f) => f.rotulo)).toEqual(["001", "002"]);
    expect(filas[0]).toMatchObject({ manzanas: 2, viviendas: 4, sinViviendas: 1, viviendasNse: [0, 4, 0, 0, 0] });
    expect(filas[1].viviendasNse).toEqual([0, 0, 0, 0, 10]);
  });

  it("reparte las manzanas en los tramos de la escala del mapa", () => {
    expect([0, 1, 2, 3, 4, 5, 6].map(rotuloNivel)).toEqual(["Sin viviendas", "1 a 11", "12 a 23", "24 a 47", "48 a 95", "96 a 191", "192 o más"]);
    const t = tramosViviendas([mz("a", "1", 0, 1), mz("b", "1", 11, 1), mz("c", "1", 12, 1), mz("d", "1", 427, 1)]);
    expect(t.map((x) => x.manzanas)).toEqual([1, 1, 1, 0, 0, 0, 1]);
    expect(t[6].viviendas).toBe(427);
  });

  it("dice cuántas manzanas juntan la mitad de las viviendas", () => {
    const r = resumenViviendas([mz("a", "1", 50, 1), mz("b", "1", 30, 1), mz("c", "1", 10, 1), mz("d", "1", 10, 1)]);
    expect(r).toEqual({ viviendas: 100, mediana: 20, mitadEn: 1, mitadPct: 0.25 });
    expect(resumenViviendas([])).toEqual({ viviendas: 0, mediana: null, mitadEn: 0, mitadPct: null });
  });

  it("resume manzanas, top de viviendas y NSE", () => {
    const ms = [mz("a", "1", 0, 2, 10), mz("b", "1", 8, 2, 20), mz("c", "1", 8, 4, 30)];
    expect(resumenManzanas(ms)).toEqual({ manzanas: 3, sinViviendas: 1, areaMediana: 400 });
    expect(manzanasConMasViviendas(ms, 5).map((m) => m.id)).toEqual(["b", "c"]);
    expect(manzanasPorNse(ms)[1]).toEqual({ nse: 2, manzanas: 2, viviendas: 8 });
    expect(mediana([3, 1, 2])).toBe(2);
  });

  it("suma la red vial por jerarquía", () => {
    const r = resumenVias([
      { rango: 2, titulo: "Avenidas", vias: [{ clave: "a", nombre: "A", longitudM: 1000 } as never] },
      { rango: 1, titulo: "Jirones", vias: [{ clave: "b", nombre: "B", longitudM: 250 } as never, { clave: "c", nombre: "C", longitudM: 250 } as never] },
    ]);
    expect(r.conNombre).toBe(3);
    expect(r.metros).toBe(1500);
    expect(r.porRango).toEqual([{ rango: 3, vias: 0, metros: 0 }, { rango: 2, vias: 1, metros: 1000 }, { rango: 1, vias: 2, metros: 500 }]);
  });
});
