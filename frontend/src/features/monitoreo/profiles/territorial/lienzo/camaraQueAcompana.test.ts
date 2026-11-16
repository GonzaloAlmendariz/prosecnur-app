import { describe, expect, it } from "vitest";
import { aPantalla, encuadre } from "../../../../hojasRuta/mapa/lienzo/camara";
import { cajaParaSeguir, limiteQueAbarca } from "./camaraQueAcompana";
import { cajaDeTarjeta } from "./tarjetaEmergente";

// UMP 67: manzana de 40 × 120 m y el formulario 8 a unos 904 m al oeste, como en la reproducción de la QA.
const MANZANA = [0, 0, 40, 120] as const;
const LEJANO: [number, number] = [-880, 200];

describe("la cámara encuadra el formulario lejano", () => {
  it("la caja del vuelo lleva la manzana y el formulario que llega, esté donde esté", () => {
    const caja = cajaParaSeguir({ manzanas: [MANZANA], llegado: LEJANO, jornada: [[30, 60]] });
    expect(caja[0]).toBeLessThanOrEqual(LEJANO[0]);
    expect(caja[3]).toBeGreaterThanOrEqual(LEJANO[1]);
    expect(caja[0]).toBeLessThanOrEqual(MANZANA[0]);
    expect(caja[2]).toBeGreaterThanOrEqual(MANZANA[2]);
  });

  it("con ese vuelo, el formulario y su tarjeta entera quedan dentro del lienzo, bajo la miga", () => {
    const tamano = { w: 900, h: 560 };
    const franjas = { arriba: 56, abajo: 70 };
    const camara = encuadre(cajaParaSeguir({ manzanas: [MANZANA], llegado: LEJANO }), tamano, 0.2, 0, franjas);
    const [x, y] = aPantalla(camara, tamano, LEJANO[0], LEJANO[1]);
    expect(x).toBeGreaterThan(0);
    expect(x).toBeLessThan(tamano.w);
    expect(y).toBeGreaterThan(franjas.arriba);
    expect(y).toBeLessThan(tamano.h - franjas.abajo);
    const tarjeta = cajaDeTarjeta(x, y, tamano.w, franjas.arriba);
    expect(tarjeta.x).toBeGreaterThanOrEqual(0);
    expect(tarjeta.x + tarjeta.w).toBeLessThanOrEqual(tamano.w);
    expect(tarjeta.y).toBeGreaterThanOrEqual(franjas.arriba);
    expect(tarjeta.y + tarjeta.h).toBeLessThanOrEqual(tamano.h);
  });

  it("el límite de cámara de la UMP abarca sus formularios, también los de fuera del distrito", () => {
    const limite = limiteQueAbarca([0, 0, 500, 500], [[-900, 200], [100, 100]], 400);
    expect(limite).toEqual([-1300, -400, 900, 900]);
    expect(limiteQueAbarca(null, [], 400)).toBeNull();
  });

  it("sin manzana, la caja es la del formulario con su lado mínimo", () => {
    expect(cajaParaSeguir({ manzanas: [], llegado: [100, 100], minimo: 120 })).toEqual([40, 40, 160, 160]);
  });
});
