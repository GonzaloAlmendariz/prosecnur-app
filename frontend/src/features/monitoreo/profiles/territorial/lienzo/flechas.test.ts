import { describe, expect, it } from "vitest";
import { AIRE_DE_PUNTA, apartarFlechas, cajaLibre, cruceConElBorde, dentroDeCaja, flechaDelFormulario, puntaDeFlecha, retirarPunta } from "./flechas";
import { LARGO_DE_FLECHA } from "./marcador";

const reserva = { arriba: 56, abajo: 70, lados: 24 };

describe("flechas de borde", () => {
  it("la zona libre se achica en el radio: el marcador que asoma bajo la leyenda pasa a flecha", () => {
    // Lienzo de 612 x 340 con la leyenda desde y = 280: el centro en 276 se veía, pero su borde inferior (287) quedaba tapado.
    const caja = cajaLibre(612, 340, { ...reserva, abajo: 340 - 280 }, 12)!;
    expect(dentroDeCaja(caja, 300, 276)).toBe(false);
    expect(flechaDelFormulario(caja, { px: 300, py: 276 })).not.toBeNull();
    expect(flechaDelFormulario(caja, { px: 300, py: 200 })).toBeNull();
  });

  it("la flecha va donde el tramo con el formulario visible cruza el borde, no en la recta desde el centro", () => {
    const caja = cajaLibre(1200, 700, reserva, 12)!;
    // El 9 se ve en (600, 203); el 8 está fuera a la izquierda, a la misma altura: el tramo es horizontal.
    const flecha = flechaDelFormulario(caja, { px: -400, py: 203 }, [{ px: 600, py: 203 }])!;
    expect(flecha.x).toBeCloseTo(caja.x0);
    expect(flecha.y).toBeCloseTo(203);
    expect(flecha.angulo).toBeCloseTo(Math.PI);
    // Sin vecino visible, la recta desde el centro deja la flecha lejos de esa línea.
    const sinTramo = flechaDelFormulario(caja, { px: -400, py: 203 })!;
    expect(Math.abs(sinTramo.y - 203)).toBeGreaterThan(40);
  });

  it("un vecino que tampoco se ve no sirve: se usa el siguiente que sí", () => {
    const caja = cajaLibre(1200, 700, reserva, 12)!;
    const flecha = flechaDelFormulario(caja, { px: 600, py: 900 }, [{ px: -50, py: 300 }, { px: 500, py: 400 }])!;
    expect(flecha.y).toBeCloseTo(caja.y1);
    // Sobre la recta de (500, 400) a (600, 900).
    expect(flecha.x).toBeCloseTo(500 + (100 * (caja.y1 - 400)) / 500);
  });

  it("el cruce queda sobre el segmento", () => {
    const caja = { x0: 0, y0: 0, x1: 100, y1: 100 };
    expect(cruceConElBorde(caja, 50, 50, 150, 100)).toMatchObject({ x: 100, y: 75 });
    expect(cruceConElBorde(caja, 150, 50, 200, 50)).toBeNull();
  });

  it("una flecha no se dibuja encima de un marcador visible ni de otra flecha", () => {
    const caja = cajaLibre(612, 340, { ...reserva, abajo: 60 }, 12)!;
    const minimo = 25;
    // El 7 se ve justo encima del borde inferior; las flechas del 11 y de otro caen sobre él.
    const visible = { x: 300, y: caja.y1 - 4 };
    const puestas = apartarFlechas([
      { x: 296, y: caja.y1, angulo: Math.PI / 2 },
      { x: 300, y: caja.y1, angulo: Math.PI / 2 },
    ], [visible], minimo, caja);
    for (const flecha of puestas) {
      expect(Math.hypot(flecha.x - visible.x, flecha.y - visible.y)).toBeGreaterThanOrEqual(minimo);
      expect(flecha.y).toBe(caja.y1);
      expect(flecha.x).toBeGreaterThanOrEqual(caja.x0);
      expect(flecha.x).toBeLessThanOrEqual(caja.x1);
    }
    expect(Math.hypot(puestas[0].x - puestas[1].x, puestas[0].y - puestas[1].y)).toBeGreaterThanOrEqual(minimo);
  });

  it("en un borde vertical se desliza en y", () => {
    const caja = { x0: 30, y0: 60, x1: 500, y1: 300 };
    const [puesta] = apartarFlechas([{ x: 30, y: 150, angulo: Math.PI }], [{ x: 34, y: 150 }], 25, caja);
    expect(puesta.x).toBe(30);
    expect(Math.abs(puesta.y - 150)).toBeGreaterThanOrEqual(20);
  });

  it("la flecha libre no se mueve", () => {
    const caja = { x0: 30, y0: 60, x1: 500, y1: 300 };
    expect(apartarFlechas([{ x: 30, y: 150, angulo: 0 }], [{ x: 200, y: 150 }], 25, caja)).toEqual([{ x: 30, y: 150, angulo: 0 }]);
  });
});

describe("punta y halo de las flechas (UMP 67 a 1024 x 600)", () => {
  // Lienzo de 612 x 420 con la leyenda desde y = 350: la reserva de abajo es la medida.
  const medida = { arriba: 56, abajo: 420 - 350, lados: 24 };
  const libre = cajaLibre(612, 420, medida, 12)!;
  const zona = cajaLibre(612, 420, medida, AIRE_DE_PUNTA)!;

  it("la punta de la flecha que apunta abajo queda a 6 px o más de la leyenda", () => {
    // El 11 está fuera, abajo: su flecha en el borde de la zona libre, apuntando hacia él.
    const cruda = flechaDelFormulario(libre, { px: 330, py: 600 })!;
    expect(puntaDeFlecha(cruda, LARGO_DE_FLECHA).y).toBeGreaterThan(350 - AIRE_DE_PUNTA);
    const retirada = retirarPunta(cruda, zona, LARGO_DE_FLECHA);
    expect(puntaDeFlecha(retirada, LARGO_DE_FLECHA).y).toBeLessThanOrEqual(350 - AIRE_DE_PUNTA + 1e-9);
    // Retrocede sobre su propia recta: el ángulo no cambia y el punto sigue en la línea hacia el formulario.
    expect(retirada.angulo).toBe(cruda.angulo);
    const cruz = (retirada.x - cruda.x) * Math.sin(cruda.angulo) - (retirada.y - cruda.y) * Math.cos(cruda.angulo);
    expect(Math.abs(cruz)).toBeLessThan(1e-9);
  });

  it("en cualquier dirección la punta queda dentro de la zona, y la flecha que ya cabía no se mueve", () => {
    for (let k = 0; k < 24; k += 1) {
      const angulo = (k / 24) * Math.PI * 2;
      const cruda = flechaDelFormulario(libre, { px: 306 + Math.cos(angulo) * 2000, py: 203 + Math.sin(angulo) * 2000 })!;
      const punta = puntaDeFlecha(retirarPunta(cruda, zona, LARGO_DE_FLECHA), LARGO_DE_FLECHA);
      expect(dentroDeCaja({ x0: zona.x0 - 1e-9, y0: zona.y0 - 1e-9, x1: zona.x1 + 1e-9, y1: zona.y1 + 1e-9 }, punta.x, punta.y)).toBe(true);
    }
    const quieta = { x: 300, y: 200, angulo: 0 };
    expect(retirarPunta(quieta, zona, LARGO_DE_FLECHA)).toBe(quieta);
  });

  it("la flecha del elegido, con su halo, se aparta más de los marcadores vecinos", () => {
    const visibles = [{ x: 300, y: libre.y1 - 20 }, { x: 330, y: libre.y1 - 18 }];
    const elegida = { x: 315, y: libre.y1, angulo: Math.PI / 2 };
    const conHalo = 33;
    const [comun] = apartarFlechas([elegida], visibles, 25, libre);
    expect(Math.min(...visibles.map((v) => Math.hypot(v.x - comun.x, v.y - comun.y)))).toBeLessThan(conHalo);
    const [propia] = apartarFlechas([elegida], visibles, 25, libre, [conHalo]);
    for (const v of visibles) expect(Math.hypot(v.x - propia.x, v.y - propia.y)).toBeGreaterThanOrEqual(conHalo);
  });
});
