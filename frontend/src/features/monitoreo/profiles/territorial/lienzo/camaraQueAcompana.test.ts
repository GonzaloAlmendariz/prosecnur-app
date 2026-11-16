import { describe, expect, it } from "vitest";
import { aPantalla, encuadre } from "../../../../hojasRuta/mapa/lienzo/camara";
import { cajaConLugarParaTarjeta, cajaParaSeguir, hayLugarParaTarjeta, limiteQueAbarca } from "./camaraQueAcompana";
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

  describe("el punto que llega deja lugar a su tarjeta (UMP 67 a 1024 x 600)", () => {
    // Lienzo de 612 x 380, miga hasta 56 y leyenda desde 290; la manzana a la izquierda y el 9 a 300 m al este.
    const tamano = { w: 612, h: 380 };
    const franjas = { arriba: 52, abajo: 70 };
    const zona = { arriba: 56, abajo: 90 };
    const llegado: [number, number] = [300, 60];
    const abarca = cajaParaSeguir({ manzanas: [MANZANA], llegado });

    it("antes: el vuelo dejaba el 9 pegado al borde derecho, sin lugar para la tarjeta", () => {
      const punto = aPantalla(encuadre(abarca, tamano, 0.2, 0, franjas), tamano, llegado[0], llegado[1]);
      expect(punto[0]).toBeGreaterThan(612 - 123);
      expect(hayLugarParaTarjeta(punto, tamano, zona)).toBe(false);
    });

    it("con la reserva, la tarjeta entera cabe junto al punto y la manzana sigue a la vista", () => {
      const caja = cajaConLugarParaTarjeta({ caja: abarca, llegado, tamano, pad: 0.2, franjas, zona });
      const camara = encuadre(caja, tamano, 0.2, 0, franjas);
      const punto = aPantalla(camara, tamano, llegado[0], llegado[1]);
      expect(hayLugarParaTarjeta(punto, tamano, zona)).toBe(true);
      const tarjeta = cajaDeTarjeta(punto[0], punto[1], tamano.w, zona.arriba);
      expect(tarjeta.x).toBeGreaterThanOrEqual(8);
      expect(tarjeta.x + tarjeta.w).toBeLessThanOrEqual(tamano.w - 8);
      expect(tarjeta.y).toBeGreaterThanOrEqual(zona.arriba);
      expect(tarjeta.y + tarjeta.h).toBeLessThanOrEqual(tamano.h - zona.abajo);
      // Amplía, no corre: la manzana entera queda dentro del lienzo, bajo la miga.
      const [x0, y0] = aPantalla(camara, tamano, MANZANA[0], MANZANA[1]);
      const [x1, y1] = aPantalla(camara, tamano, MANZANA[2], MANZANA[3]);
      expect(x0).toBeGreaterThanOrEqual(0);
      expect(x1).toBeLessThanOrEqual(tamano.w);
      expect(y0).toBeGreaterThanOrEqual(franjas.arriba);
      expect(y1).toBeLessThanOrEqual(tamano.h - franjas.abajo);
      // Lo justo: no se aleja más de lo que hace falta (el punto no se va al centro).
      expect(punto[0]).toBeGreaterThan(612 - 123 - 12);
    });

    it("si el punto ya tiene lugar, la caja no cambia", () => {
      const holgada = cajaParaSeguir({ manzanas: [MANZANA], llegado: [60, 60] });
      expect(cajaConLugarParaTarjeta({ caja: holgada, llegado: [60, 60], tamano, pad: 0.2, franjas, zona })).toEqual([...holgada]);
    });
  });
});
