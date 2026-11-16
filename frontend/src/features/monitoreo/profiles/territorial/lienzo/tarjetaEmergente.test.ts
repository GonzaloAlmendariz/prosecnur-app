import { describe, expect, it } from "vitest";
import { seTocanEnPantalla } from "./separar";
import { cajaDeTarjeta, conPico } from "./tarjetaEmergente";
import { cajaDeMarcadorDibujado } from "./marcador";

const marcador = (x: number, y: number) => ({ x: x - 12, y: y - 12, w: 24, h: 24 });

describe("la tarjeta emergente elige el lado que no tapa marcadores", () => {
  it("sin entorno, arriba y centrada, como siempre (192 x 66 desde que se aligeró; antes 214 x 82)", () => {
    expect(cajaDeTarjeta(300, 300, 612, 56)).toEqual({ x: 204, y: 210, w: 192, h: 66, abajo: false, lado: "arriba", compacta: false, libre: true, visible: true });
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

  describe("UMP 67 a 1024 x 600, medida en la app: el 9 junto al borde derecho y el 2 arriba a su izquierda", () => {
    // Lienzo de 612 px con la miga hasta 56 y la leyenda desde 290. El 9 llega en (548, 168); la tarjeta
    // arriba (390,62 a 604,151 con el pico) tapaba 17 de los 22 px del 2, en (518, 138), y el rótulo de la manzana.
    const nueve = { x: 548, y: 168 };
    const dos = cajaDeMarcadorDibujado(518, 138);
    const rotulo = { x: 400, y: 96, w: 130, h: 16 };
    const vecinos = [cajaDeMarcadorDibujado(400, 205), cajaDeMarcadorDibujado(440, 160), cajaDeMarcadorDibujado(420, 140)];
    const ocupadas = [dos, rotulo, ...vecinos];
    const tocaAlguna = (caja: Parameters<typeof conPico>[0], cajas: readonly { x: number; y: number; w: number; h: number }[]) =>
      cajas.some((otra) => seTocanEnPantalla(conPico(caja), otra));

    it("antes: arriba tapaba el 2 y el rótulo", () => {
      const antes = conPico(cajaDeTarjeta(nueve.x, nueve.y, 612, 56));
      // Pegada al margen derecho del lienzo (612 - 192 - 8).
      expect(antes.x).toBe(412);
      expect(seTocanEnPantalla(antes, dos)).toBe(true);
      expect(seTocanEnPantalla(antes, rotulo)).toBe(true);
    });

    it("la entera no tiene lugar libre: se dibuja la compacta, sin tocar el 2, el rótulo ni los demás", () => {
      const elegida = cajaDeTarjeta(nueve.x, nueve.y, 612, 56, { ocupadas, limiteAbajo: 290 });
      expect(elegida.libre).toBe(true);
      expect(elegida.compacta).toBe(true);
      expect(elegida.h).toBeLessThan(82);
      expect(tocaAlguna(elegida, ocupadas)).toBe(false);
      expect(elegida.x).toBeGreaterThanOrEqual(8);
      expect(elegida.x + elegida.w).toBeLessThanOrEqual(612 - 8);
      expect(elegida.y).toBeGreaterThanOrEqual(56);
      expect(elegida.y + elegida.h).toBeLessThanOrEqual(290);
      // El pico sigue sobre el punto.
      expect(nueve.x).toBeGreaterThanOrEqual(elegida.x + 16);
      expect(nueve.x).toBeLessThanOrEqual(elegida.x + elegida.w - 16);
    });

    it("con lugar para la entera (sin los de abajo), va la entera y tampoco toca el 2 ni el rótulo", () => {
      const sinVecinos = [dos, rotulo];
      const elegida = cajaDeTarjeta(nueve.x, nueve.y, 612, 56, { ocupadas: sinVecinos, limiteAbajo: 290 });
      expect(elegida.libre).toBe(true);
      expect(elegida.compacta).toBe(false);
      expect(tocaAlguna(elegida, sinVecinos)).toBe(false);
    });

    it("si tampoco cabe la compacta libre, se dibuja igual: compacta, donde menos tapa, sin tocar su marcador ni el rótulo", () => {
      // Antes devolvía libre: false y la tarjeta no se dibujaba (faltaban la del 9 a 1440 y las del 7 y el 10 a 1024).
      const ajenos = [dos, ...vecinos, cajaDeMarcadorDibujado(560, 205), cajaDeMarcadorDibujado(470, 175)];
      const propio = cajaDeMarcadorDibujado(nueve.x, nueve.y);
      const elegida = cajaDeTarjeta(nueve.x, nueve.y, 612, 56, { ocupadas: ajenos, intocables: [propio, rotulo], limiteAbajo: 290 });
      expect(elegida.libre).toBe(false);
      expect(elegida.visible).toBe(true);
      expect(elegida.compacta).toBe(true);
      expect(tocaAlguna(elegida, [propio, rotulo])).toBe(false);
      expect(elegida.y).toBeGreaterThanOrEqual(56);
      expect(elegida.y + elegida.h).toBeLessThanOrEqual(290);
      // Tapa parcialmente algún marcador ajeno, pero no todos.
      const tapados = ajenos.filter((otra) => seTocanEnPantalla(conPico(elegida), otra, 2)).length;
      expect(tapados).toBeGreaterThan(0);
      expect(tapados).toBeLessThan(ajenos.length);
    });

    it("sólo queda sin dibujar si toda posición toca algo intocable", () => {
      const propio = cajaDeMarcadorDibujado(nueve.x, nueve.y);
      const muro = { x: 0, y: 0, w: 612, h: 158 };
      const piso = { x: 0, y: 178, w: 612, h: 200 };
      const elegida = cajaDeTarjeta(nueve.x, nueve.y, 612, 56, { ocupadas: [], intocables: [propio, muro, piso], limiteAbajo: 290 });
      expect(elegida.visible).toBe(false);
    });
  });
});
