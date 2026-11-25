/**
 * Las medidas de lectura del arnés (`medirLectura.ts`), cada una con un caso sembrado: el defecto puesto a mano tiene
 * que salir, y el caso sano, no.
 */
import { describe, expect, it } from "vitest";
import { aRgb } from "./medir";
import { bajoElPie, contrasteDe, contrasteExigido, enVariosRenglones, franjasVacias, palabrasDe, perdidoPorRecorte, puedeContener, saleDe, sePisan, type Rect } from "./medirLectura";

const r = (left: number, top: number, right: number, bottom: number): Rect => ({ left, top, right, bottom });

describe("aire: franjas vacías dentro del cuerpo", () => {
  const cuerpo = r(0, 0, 600, 400);
  it("un radar de 257 px en un cuerpo de 400 deja una franja arriba y otra abajo", () => {
    const franjas = franjasVacias(cuerpo, [r(0, 72, 600, 329)]);
    expect(franjas).toEqual([
      { eje: "alto", desde: 0, hasta: 72 },
      { eje: "alto", desde: 329, hasta: 400 },
    ]);
  });
  it("un mapa centrado con 144 px a cada lado deja dos franjas a lo ancho", () => {
    const franjas = franjasVacias(cuerpo, [r(144, 0, 456, 400)]);
    expect(franjas.map((f) => `${f.eje} ${f.hasta - f.desde}`)).toEqual(["ancho 144", "ancho 144"]);
  });
  it("una lista con lo que sobra a la derecha deja una franja a lo ancho", () => {
    expect(franjasVacias(cuerpo, [r(0, 0, 380, 400)])).toEqual([{ eje: "ancho", desde: 380, hasta: 600 }]);
  });
  it("un hueco de 48 px o menos entre dos piezas no es aire, y un cuerpo lleno tampoco", () => {
    expect(franjasVacias(cuerpo, [r(0, 0, 600, 180), r(0, 228, 600, 400)])).toEqual([]);
    expect(franjasVacias(cuerpo, [r(0, 0, 276, 400), r(300, 0, 600, 400)])).toEqual([]);
  });
  it("lo que se sale del cuerpo no cuenta de más y sin contenido no hay nada que medir", () => {
    expect(franjasVacias(cuerpo, [r(-20, -20, 620, 420)])).toEqual([]);
    expect(franjasVacias(cuerpo, [])).toEqual([]);
  });
});

describe("fuera_de_caja y bajo_el_pie", () => {
  it("un rótulo que pasa 12 px del borde derecho de su panel sale 12 px", () => {
    expect(saleDe(r(150, 10, 212, 26), r(0, 0, 200, 100))).toBe(12);
    expect(saleDe(r(150, 10, 198, 26), r(0, 0, 200, 100))).toBe(0);
  });
  it("una nota que baja 18 px sobre el pie se reporta; una que termina encima, no", () => {
    const pie = r(0, 300, 600, 330);
    expect(bajoElPie([r(16, 280, 400, 318)], pie)).toBe(18);
    expect(bajoElPie([r(16, 260, 400, 298)], pie)).toBe(0);
    // A otro lado del pie (sin compartir columna) no lo pisa.
    expect(bajoElPie([r(700, 280, 800, 318)], pie)).toBe(0);
  });
});

describe("fuera_de_caja: qué caja contiene a un texto", () => {
  it("un panel contiene a su rótulo; un punto de 8 px o una guía de 1 px, no", () => {
    const rotulo = r(100, 10, 140, 24);
    expect(puedeContener(r(0, 0, 200, 100), rotulo)).toBe(true);
    expect(puedeContener(r(90, 13, 98, 21), rotulo)).toBe(false);
    expect(puedeContener(r(0, 16, 300, 17), rotulo)).toBe(false);
  });
});

describe("recortado: un texto cortado por un lado sin indicarlo", () => {
  it("una cifra que pierde 8 px a la derecha dentro de su tramo se reporta; entera, no", () => {
    expect(perdidoPorRecorte(r(100, 10, 130, 24), r(100, 10, 122, 24))).toBe(8);
    expect(perdidoPorRecorte(r(100, 10, 130, 24), r(100, 10, 130, 24))).toBe(0);
  });
  it("cortado por la izquierda o por arriba también; lo de abajo lo mide otro código", () => {
    expect(perdidoPorRecorte(r(100, 10, 130, 24), r(106, 10, 130, 24))).toBe(6);
    expect(perdidoPorRecorte(r(100, 10, 130, 24), r(100, 15, 130, 24))).toBe(5);
    expect(perdidoPorRecorte(r(100, 10, 130, 24), r(100, 10, 130, 18))).toBe(0);
  });
});

describe("montado: dos textos que se pisan", () => {
  it("dos rótulos que comparten 12 por 10 px se pisan; uno al lado del otro o rozándose, no", () => {
    expect(sePisan(r(0, 0, 60, 14), r(48, 4, 110, 18))).toBe(true);
    expect(sePisan(r(0, 0, 60, 14), r(62, 0, 110, 14))).toBe(false);
    // Hasta 3 px de roce (el alto de línea de dos renglones seguidos) no es pisarse.
    expect(sePisan(r(0, 0, 60, 14), r(0, 12, 60, 26))).toBe(false);
  });
});

describe("palabra_partida", () => {
  it("\"Much\" en un renglón y \"o\" en el siguiente es una palabra partida", () => {
    expect(enVariosRenglones([r(0, 0, 40, 16), r(0, 18, 9, 34)])).toBe(true);
    expect(enVariosRenglones([r(0, 0, 49, 16)])).toBe(false);
    // Dos cajas del mismo renglón (un cambio de fuente a media palabra) no son dos renglones.
    expect(enVariosRenglones([r(0, 0, 20, 16), r(20, 1, 49, 17)])).toBe(false);
  });
  it("las palabras se cuentan sin guiones, barras ni cifras sueltas", () => {
    expect(palabrasDe("Ni de acuerdo, socio-económico 5").map((p) => p.palabra)).toEqual(["Ni", "de", "acuerdo", "socio", "económico"]);
    expect(palabrasDe("Mucho")).toEqual([{ palabra: "Mucho", desde: 0, hasta: 5 }]);
  });
});

describe("contraste", () => {
  const blanco = { c: [255, 255, 255] as const, a: 1 };
  it("tinta blanca sobre un azul al 56 % de intensidad no llega a 4.5 a 1", () => {
    // El azul del mapa de calor mezclado al 56 % con blanco.
    const celda = { c: [118, 139, 189] as const, a: 1 };
    expect(contrasteDe(blanco, [celda], [255, 255, 255])).toBeLessThan(4.5);
    expect(contrasteDe({ c: [20, 28, 46], a: 1 }, [celda], [255, 255, 255])).toBeGreaterThan(4.5);
  });
  it("una capa traslúcida se compone con lo que tiene debajo, y la tinta traslúcida, con su fondo", () => {
    const negro = { c: [0, 0, 0] as const, a: 1 };
    expect(contrasteDe(negro, [], [255, 255, 255])).toBeCloseTo(21, 0);
    // Negro al 50 % sobre blanco es un gris medio: 128 sobre 255.
    expect(contrasteDe({ c: [0, 0, 0], a: 0.5 }, [], [255, 255, 255])).toBeCloseTo(3.95, 1);
    // Una capa negra al 50 % sobre blanco deja un fondo gris: la tinta negra pierde contraste.
    expect(contrasteDe(negro, [{ c: [0, 0, 0], a: 0.5 }], [255, 255, 255])).toBeCloseTo(5.32, 1);
  });
  it("la letra grande pide 3 a 1 y la de lectura 4.5 a 1", () => {
    expect(contrasteExigido(13)).toBe(4.5);
    expect(contrasteExigido(24)).toBe(3);
  });
});

describe("contraste: el color que se lee de la hoja", () => {
  const canales = (css: string) => aRgb(css)?.c.map((v) => Math.round(v));
  it("lee la tinta que la hoja calcula con color relativo (XYZ) sin tomar el 65 del nombre por un canal", () => {
    // Blanco y negro en XYZ D65, que es como queda `color(from … xyz-d65 …)` ya calculado.
    expect(canales("color(xyz-d65 0.9505 1 1.089)")).toEqual([255, 255, 255]);
    expect(canales("color(xyz-d65 0 0 0)")).toEqual([0, 0, 0]);
    // La tinta oscura del mapa de calor (luminancia 0.0145) es un gris casi negro, no un color fuera de rango.
    const tinta = canales("color(xyz-d65 0.01378 0.0145 0.01579)") ?? [];
    expect(Math.max(...tinta) - Math.min(...tinta)).toBeLessThanOrEqual(2);
    expect(tinta[0]).toBeGreaterThan(20);
    expect(tinta[0]).toBeLessThan(40);
  });
  it("lee igual que antes rgb, rgba y color(srgb), con su opacidad", () => {
    expect(aRgb("rgb(10, 20, 30)")).toEqual({ c: [10, 20, 30], a: 1 });
    expect(aRgb("rgba(10, 20, 30, 0.5)")).toEqual({ c: [10, 20, 30], a: 0.5 });
    expect(canales("color(srgb 1 0 0.5)")).toEqual([255, 0, 128]);
    expect(aRgb("color(srgb 1 0 0 / 0.25)")?.a).toBe(0.25);
    expect(aRgb("color(xyz-d65 0.2 0.2 0.2 / 0.5)")?.a).toBe(0.5);
    expect(aRgb("transparent")).toBeNull();
  });
});
