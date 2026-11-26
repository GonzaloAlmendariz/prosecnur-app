import { describe, expect, it } from "vitest";

import { cuadrosDelViaje, msDelToken, poseDeDestino, poseDeOrigen, transformDe } from "./geometriaDelViaje";

describe("geometría del viaje del bloque a la escena grabada", () => {
  it("el origen es la caja en pantalla del bloque, con la escala del lienzo", () => {
    // Un bloque de 600 x 300 en la página, visto al 55 %.
    expect(poseDeOrigen({ left: 100, top: 200, width: 330, height: 165 }, 600, 300)).toEqual({ x: 100, y: 200, escala: 0.55 });
  });

  it("el destino encaja el bloque entero y centrado, sin deformarlo", () => {
    // Miniatura 16:9 de 256 x 144: un bloque ancho (2:1) toca los lados y se centra en alto.
    const ancho = poseDeDestino({ left: 1000, top: 100, width: 256, height: 144 }, 600, 300);
    expect(ancho.escala).toBeCloseTo(256 / 600);
    expect(ancho.x).toBeCloseTo(1000);
    expect(ancho.y).toBeCloseTo(100 + (144 - 300 * (256 / 600)) / 2);
    // Un bloque alto (1:2) toca arriba y abajo y se centra en ancho.
    const alto = poseDeDestino({ left: 1000, top: 100, width: 256, height: 144 }, 200, 400);
    expect(alto.escala).toBeCloseTo(144 / 400);
    expect(alto.y).toBeCloseTo(100);
    expect(alto.x).toBeCloseTo(1000 + (256 - 200 * (144 / 400)) / 2);
  });

  it("solo anima transform y opacidad, y se funde al llegar", () => {
    const cuadros = cuadrosDelViaje({ x: 0, y: 0, escala: 1 }, { x: 10, y: 20, escala: 0.5 });
    for (const c of cuadros) expect(Object.keys(c).filter((k) => k !== "easing").sort()).toEqual(["offset", "opacity", "transform"]);
    // La curva va en el tramo del viaje, no en el fundido.
    expect(cuadrosDelViaje({ x: 0, y: 0, escala: 1 }, { x: 1, y: 1, escala: 1 }, "ease")[0].easing).toBe("ease");
    expect(cuadros.map((c) => c.opacity)).toEqual([1, 1, 0]);
    expect(cuadros[2].transform).toBe(transformDe({ x: 10, y: 20, escala: 0.5 }));
  });

  it("lee los tokens de duración en ms o en s", () => {
    expect(msDelToken(" 520ms", 1)).toBe(520);
    expect(msDelToken("0.06s", 1)).toBe(60);
    expect(msDelToken("", 520)).toBe(520);
  });

  it("una medida vacía no rompe la pose", () => {
    expect(poseDeOrigen({ left: 0, top: 0, width: 10, height: 10 }, 0, 0).escala).toBe(1);
    expect(poseDeDestino({ left: 5, top: 6, width: 10, height: 10 }, 0, 0)).toEqual({ x: 5, y: 6, escala: 1 });
  });
});
