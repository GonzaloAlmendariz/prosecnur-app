/**
 * Barrido 8 de bloques (2026-11-25): lo que cambió en el arnés y en los bloques para bajar montado, recortado y
 * contraste sin esconder nada. Cada caso tiene su rojo con el código de antes.
 */
// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { lugarDelRotuloDeAnillo } from "../bloques/Radar";
import { geometriaDeLista } from "../bloques/comparado/reparto/geometriaDelReparto";
import { lugarDelRotulo } from "../bloques/comparado/reparto/ListaRepartida";
import { conEspeciales, CONTENIDOS } from "./datosDelBarrido";
import { piezaDelArnes } from "./datosDelArnes";
import { apagadoPorSuCaja } from "./medir";
import { esMarcaDeEje } from "./medirLectura";

const distancia = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe("radar: los rótulos de anillo no se pisan con pocos ejes", () => {
  it("con 3 ejes, los rótulos de 50 % y 100 % quedan a la mitad del radio uno del otro (antes, a un cuarto)", () => {
    // En el medio del lado del triángulo (lo de antes) la separación era 38 * 0.5 * cos(60°) = 9.5.
    expect(distancia(lugarDelRotuloDeAnillo(3, 0.5), lugarDelRotuloDeAnillo(3, 1))).toBeCloseTo(19, 5);
  });
  it("la separación es la misma con cualquier número de ejes", () => {
    for (const n of [3, 4, 5, 8]) expect(distancia(lugarDelRotuloDeAnillo(n, 0.5), lugarDelRotuloDeAnillo(n, 1))).toBeCloseTo(19, 5);
  });
  it("va arriba a la izquierda, entre el último eje y el primero", () => {
    const p = lugarDelRotuloDeAnillo(5, 1);
    expect(p.x).toBeLessThan(50);
    expect(p.y).toBeLessThan(50);
  });
});

describe("lista comparada: el rótulo del Total no sale de la fila", () => {
  it("centrado sobre la línea cuando cabe", () => {
    expect(lugarDelRotulo(100, 200, 0.5, 80, 400)).toBe(60);
  });
  it("cerca del borde derecho se corre hacia adentro (antes salía 20 px)", () => {
    const izquierda = lugarDelRotulo(150, 100, 0.9, 200, 280) + 150;
    expect(izquierda + 200).toBeLessThanOrEqual(280);
  });
  it("puede ocupar la esquina sobre los nombres, nunca antes del comienzo de la fila", () => {
    expect(lugarDelRotulo(150, 100, 0.1, 200, 400) + 150).toBeGreaterThanOrEqual(0);
  });
});

describe("lista comparada: la columna de la cifra cabe su cifra más larga", () => {
  it("con una cifra ancha la columna crece; sin medida queda la de partida", () => {
    const sin = geometriaDeLista({ ancho: 250, u: 0.5, anchoDeNombres: 60, anchoDeBases: 40, t: 2 });
    const con = geometriaDeLista({ ancho: 250, u: 0.5, anchoDeNombres: 60, anchoDeBases: 40, anchoDeCifras: 70, t: 2 });
    expect(sin.cifra).toBeLessThan(70 * 1.3);
    expect(con.cifra).toBeGreaterThanOrEqual(70 * 1.3);
  });
});

describe("arnés: el contenido especial cuadra", () => {
  it("la opción con 100.0 % deja a las demás en cero y lo publicado suma uno", () => {
    const p = piezaDelArnes({ tipo: "barras", categorias: CONTENIDOS.especial.opciones, largo: "corto", series: 2 });
    if (!p.resultado) throw new Error("sin resultado");
    const r = conEspeciales(p.resultado);
    const publicadas = r.celdas.filter((c) => c.valor !== null).reduce((s, c) => s + (c.valor ?? 0), 0);
    expect(publicadas).toBeCloseTo(1, 6);
    expect(r.celdas[1].estado).toBe("suprimida");
  });
});

describe("medidor: lo que no se ve no pisa a nadie", () => {
  it("un texto dentro de una caja con opacidad 0 está apagado", () => {
    document.body.innerHTML = '<div style="opacity: 0"><span id="a">Total</span></div><span id="b">Total</span>';
    expect(apagadoPorSuCaja(document.getElementById("a") as HTMLElement)).toBe(true);
    expect(apagadoPorSuCaja(document.getElementById("b") as HTMLElement)).toBe(false);
  });
  it("la marca de una guía de eje es marca de eje; un rótulo cualquiera, no", () => {
    document.body.innerHTML = '<span class="tb-dcmp-guia-x"><small id="m">100</small></span><span class="tb-lsup-guia"><small id="n">50 %</small></span><span class="tb-cruce-rot"><small id="o">180 casos</small></span>';
    expect(esMarcaDeEje(document.getElementById("m") as HTMLElement)).toBe(true);
    expect(esMarcaDeEje(document.getElementById("n") as HTMLElement)).toBe(true);
    expect(esMarcaDeEje(document.getElementById("o") as HTMLElement)).toBe(false);
  });
});
