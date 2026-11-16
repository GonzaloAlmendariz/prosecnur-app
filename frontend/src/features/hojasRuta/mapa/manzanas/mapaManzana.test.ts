import { describe, expect, it } from "vitest";
import type { PiezaVia } from "../lienzo/piezas";
import { callesCercanas, distanciaAVia, nombreDeVia } from "./MapaManzana";

const via = (nombre: string, lineas: number[][], rango: 1 | 2 | 3 = 1): PiezaVia => ({ ubigeo: "070101", rango, nombre, id: nombre, longitudM: 100, anillos: lineas, caja: [0, 0, 1, 1] });

describe("mapa propio de la manzana", () => {
  it("mide la distancia a una calle por sus tramos", () => {
    expect(distanciaAVia(0, 10, [[-50, 0, 50, 0]])).toBe(10);
    expect(distanciaAVia(60, 0, [[-50, 0, 50, 0]])).toBe(10);
  });

  it("ordena las calles cercanas desde el borde de la manzana, una vez cada nombre", () => {
    // Manzana de 100 x 100 con una calle pegada al norte y otra a 50 m al sur.
    const borde = [[0, 0, 100, 0, 100, 100, 0, 100, 0, 0]];
    const c = callesCercanas(borde, [via("JR. LORETO", [[-20, -5, 120, -5]]), via("AV. GRAU", [[-20, 150, 120, 150]], 2), via("JR. LORETO", [[-20, -40, 120, -40]])]);
    expect(c.map((x) => [x.nombre, Math.round(x.metros)])).toEqual([["Jr. Loreto", 5], ["Av. Grau", 50]]);
  });

  it("pasa a mayúsculas y minúsculas sólo los nombres en mayúsculas", () => {
    expect(nombreDeVia("JR. ANDRES DE LA VEGA")).toBe("Jr. Andres de la Vega");
    expect(nombreDeVia("Avenida Lima")).toBe("Avenida Lima");
    expect(nombreDeVia("JR. LOS ZAFIROS")).toBe("Jr. Los Zafiros");
  });
});
