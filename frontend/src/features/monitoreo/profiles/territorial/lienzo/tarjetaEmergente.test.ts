import { describe, expect, it } from "vitest";
import { seTocanEnPantalla } from "./separar";
import { cajaDeTarjeta } from "./tarjetaEmergente";
import { cajaDeMarcadorDibujado } from "./marcador";

const marcador = (x: number, y: number) => ({ x: x - 12, y: y - 12, w: 24, h: 24 });

describe("la tarjeta emergente elige el lado que no tapa marcadores", () => {
  it("sin entorno, arriba y centrada, como siempre", () => {
    expect(cajaDeTarjeta(300, 300, 612, 56)).toEqual({ x: 193, y: 194, w: 214, h: 82, abajo: false, lado: "arriba" });
  });

  it("si arriba tapa al 2, va abajo (Formulario 9, UMP 67 a 1024 px)", () => {
    // El 9 llega en (300, 220); el 2 está encima de él, donde iría la tarjeta.
    const ocupadas = [marcador(300, 220), marcador(280, 160)];
    const arriba = cajaDeTarjeta(300, 220, 612, 56);
    expect(ocupadas.some((caja) => seTocanEnPantalla(arriba, caja, 2))).toBe(true);
    const elegida = cajaDeTarjeta(300, 220, 612, 56, { ocupadas, limiteAbajo: 350 });
    expect(elegida.abajo).toBe(true);
    expect(ocupadas.slice(1).some((caja) => seTocanEnPantalla(elegida, caja, 2))).toBe(false);
    expect(elegida.y + elegida.h).toBeLessThanOrEqual(350);
  });

  it("con marcadores arriba y abajo, se corre a un lado; el pico sigue sobre el punto", () => {
    const ocupadas = [marcador(300, 220), marcador(240, 150), marcador(240, 290)];
    const elegida = cajaDeTarjeta(300, 220, 700, 56, { ocupadas, limiteAbajo: 400 });
    expect(ocupadas.slice(1).some((caja) => seTocanEnPantalla(elegida, caja, 2))).toBe(false);
    expect(300).toBeGreaterThanOrEqual(elegida.x + 16);
    expect(300).toBeLessThanOrEqual(elegida.x + elegida.w - 16);
  });

  it("abajo sólo si cabe sobre la leyenda", () => {
    const ocupadas = [marcador(300, 280), marcador(300, 220)];
    const elegida = cajaDeTarjeta(300, 280, 612, 56, { ocupadas, limiteAbajo: 350 });
    expect(elegida.abajo).toBe(false);
  });

  it("UMP 67 a 1024 x 600: el 9 bajo en el lienzo, el 2 entre el 4 y el 9; la tarjeta no tapa al 2", () => {
    // Lienzo de 612 px de ancho con la leyenda desde y = 350. El 9 llega en (300, 300): abajo no cabe.
    const x = 300;
    const y = 300;
    const dos = cajaDeMarcadorDibujado(286, 262);
    const cuatro = cajaDeMarcadorDibujado(262, 236);
    const ocupadas = [dos, cuatro, cajaDeMarcadorDibujado(330, 230), cajaDeMarcadorDibujado(200, 200)];
    const antes = cajaDeTarjeta(x, y, 612, 56);
    expect(seTocanEnPantalla({ ...antes, h: antes.h + 7 }, dos)).toBe(true);
    const elegida = cajaDeTarjeta(x, y, 612, 56, { ocupadas, limiteAbajo: 350 });
    const conPico = elegida.lado === "derecha" ? { ...elegida, x: elegida.x - 7, w: elegida.w + 7 } : elegida.lado === "izquierda" ? { ...elegida, w: elegida.w + 7 } : { ...elegida, y: elegida.lado === "abajo" ? elegida.y - 7 : elegida.y, h: elegida.h + 7 };
    for (const caja of ocupadas) expect(seTocanEnPantalla(conPico, caja)).toBe(false);
    expect(elegida.y).toBeGreaterThanOrEqual(56);
    expect(elegida.y + elegida.h).toBeLessThanOrEqual(350);
    expect(elegida.x).toBeGreaterThanOrEqual(8);
    expect(elegida.x + elegida.w).toBeLessThanOrEqual(612 - 8);
  });

  it("la caja del marcador cuenta el halo del elegido y el aro bajo el puntero", () => {
    expect(cajaDeMarcadorDibujado(0, 0).w).toBe(22);
    expect(cajaDeMarcadorDibujado(0, 0, { activo: true }).w).toBe(38);
    expect(cajaDeMarcadorDibujado(0, 0, { sobre: true }).w).toBe(30);
  });
});
