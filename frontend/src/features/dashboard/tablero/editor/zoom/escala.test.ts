import { describe, expect, it } from "vitest";

import { aireBajoLaPagina, ANCHO_DEL_LECTOR, escalaAlAncho, escalaDelLienzo, escalaDePaginaEntera, nivelSiguiente, porcentaje } from "./escala";

describe("escala del lienzo", () => {
  it("ajustada al ancho, la página de 1,200 px llena el lienzo y no pasa de 100 %", () => {
    // Los anchos útiles del lienzo a 1440, 1366 y 1024 de la Dirección: 774, 700 y 686 menos el relleno.
    expect(escalaAlAncho(742)).toBeCloseTo(0.618, 3);
    expect(escalaAlAncho(668)).toBeCloseTo(0.556, 3);
    expect(escalaAlAncho(1600)).toBe(1);
    expect(escalaAlAncho(0)).toBe(1);
    // Nunca se pasa del ancho: redondea hacia abajo.
    expect(ANCHO_DEL_LECTOR * escalaAlAncho(668)).toBeLessThanOrEqual(668);
  });

  it("página entera: cabe a lo alto y a lo ancho", () => {
    const m = { anchoUtil: 668, altoUtil: 450, altoPagina: 2385 };
    const s = escalaDePaginaEntera(m);
    expect(s * m.altoPagina).toBeLessThanOrEqual(450);
    expect(s * ANCHO_DEL_LECTOR).toBeLessThanOrEqual(668);
    // Una página corta no se agranda más que al ancho.
    expect(escalaDePaginaEntera({ anchoUtil: 668, altoUtil: 450, altoPagina: 200 })).toBe(escalaAlAncho(668));
  });

  it("cada modo da su escala", () => {
    const m = { anchoUtil: 668, altoUtil: 450, altoPagina: 2385 };
    expect(escalaDelLienzo({ modo: "ancho", nivel: 1 }, m)).toBe(escalaAlAncho(668));
    expect(escalaDelLienzo({ modo: "pagina", nivel: 1 }, m)).toBe(escalaDePaginaEntera(m));
    expect(escalaDelLienzo({ modo: "nivel", nivel: 0.75 }, m)).toBe(0.75);
  });

  it("Acercar y Alejar van al nivel siguiente desde donde está, con tope en 25 y 100 %", () => {
    expect(nivelSiguiente(0.556, "mas")).toBe(0.67);
    expect(nivelSiguiente(0.556, "menos")).toBe(0.5);
    expect(nivelSiguiente(1, "mas")).toBeNull();
    expect(nivelSiguiente(0.25, "menos")).toBeNull();
    expect(nivelSiguiente(0.12, "mas")).toBe(0.25);
  });

  it("el porcentaje se lee entero", () => {
    expect(porcentaje(0.556)).toBe("56 %");
    expect(porcentaje(1)).toBe("100 %");
  });

  it("bajo la página queda libre algo más de media pantalla del lienzo, a cualquier escala", () => {
    // El lienzo a 1440x1000 mide unos 700 px de alto útil; a 1024x600, unos 330.
    expect(aireBajoLaPagina(723)).toBe(434);
    expect(aireBajoLaPagina(723)).toBeGreaterThanOrEqual(723 / 2);
    expect(aireBajoLaPagina(723)).toBeLessThanOrEqual(723);
    expect(aireBajoLaPagina(330)).toBe(280);
    // Sin medir todavía: el mínimo, nunca cero.
    expect(aireBajoLaPagina(0)).toBe(280);
  });
});
