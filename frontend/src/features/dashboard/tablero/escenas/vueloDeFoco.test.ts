// @vitest-environment happy-dom
/**
 * El vuelo a foco: la letra vuela con la caja, lo que va a la repisa baja a su silueta y lo que viene de ella sube desde
 * ahí, y un cambio de forma se funde. happy-dom no anima: se anota qué se pidió animar.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { animarSalida, cambiosDeForma, leerRastro, volarLetras, volarPiezas, type Rastro } from "./vueloDeFoco";
import { DURACION_DE_VUELO_MS } from "./vuelo";

type Pedido = { el: Element; cuadros: Keyframe[]; opciones: KeyframeAnimationOptions };
let pedidos: Pedido[] = [];
const original = Element.prototype.animate;
beforeEach(() => {
  pedidos = [];
  Element.prototype.animate = function (this: Element, cuadros: Keyframe[] | PropertyIndexedKeyframes | null, opciones?: number | KeyframeAnimationOptions) {
    pedidos.push({ el: this, cuadros: cuadros as Keyframe[], opciones: opciones as KeyframeAnimationOptions });
    return {} as Animation;
  };
  document.body.innerHTML = `<div class="capa"><div class="tb-esc">
    <header class="tb-esc-cab"></header>
    <div class="tb-esc-bloque" data-esc-clave="u~a"><span class="tb-esc-bloque-cab"></span><div class="tb-lam-bloque" data-tipo="barras" style="--lam-zoom: 2"></div></div>
    <div class="tb-esc-bloque" data-esc-clave="u~b"><div class="tb-lam-bloque" data-tipo="dona" style="--lam-zoom: 1.2"></div></div>
    <button class="tb-esc-rep"><span data-esc-silueta="u~b"></span></button>
  </div></div>`;
});
afterEach(() => {
  Element.prototype.animate = original;
  document.body.innerHTML = "";
});
const raiz = () => document.querySelector(".tb-esc") as HTMLElement;
const slot = (k: string) => raiz().querySelector(`[data-esc-clave="${k}"]`) as HTMLElement;
const letra = (k: string) => pedidos.filter((p) => p.el === slot(k).querySelector(".tb-lam-bloque")).map((p) => p.cuadros.map((c) => (c as Record<string, unknown>)["--lam-zoom"])).find((c) => c[0] !== undefined);
const CAJA = { x: 8, y: 660, w: 64, h: 40 };

describe("la letra y el contenido en el vuelo", () => {
  it("la letra vuela desde la que tenía; el mismo tamaño no se anima", () => {
    const antes: Rastro = { letras: new Map([["u~a", 1.2], ["u~b", 1.2]]), formas: new Map(), rotulos: new Map(), siluetas: new Map(), piezas: new Map() };
    volarLetras(raiz(), antes, new Set());
    expect(letra("u~a")).toEqual(["1.2", "2"]);
    expect(letra("u~b")).toBeUndefined();
    expect(pedidos[0].opciones.duration).toBe(DURACION_DE_VUELO_MS);
  });
  it("lo que viene de la repisa crece desde su silueta, con el contenido oculto al principio", () => {
    volarLetras(raiz(), { letras: new Map([["u~a", 2]]), formas: new Map(), rotulos: new Map(), siluetas: new Map([["u~b", CAJA]]), piezas: new Map() }, new Set());
    expect(letra("u~b")).toEqual(["0.16", "1.2"]);
    expect(pedidos.find((p) => p.el.parentElement === slot("u~b") && p.cuadros[0].opacity === 0)).toBeDefined();
  });
  it("un cambio de forma funde el dibujo nuevo entre 102 y 340 ms", () => {
    volarLetras(raiz(), { letras: new Map([["u~a", 2], ["u~b", 1.2]]), formas: new Map(), rotulos: new Map(), siluetas: new Map(), piezas: new Map() }, new Set(["u~a"]));
    const p = pedidos.find((x) => x.el === slot("u~a").querySelector(".tb-lam-bloque"));
    expect(p?.opciones.duration).toBe(340);
    expect(p?.cuadros[1]).toMatchObject({ opacity: 0, offset: 0.3 });
  });
  it("una pieza que sigue en la repisa vuela a su nuevo lugar; la que no cambia, no", () => {
    const antes = leerRastro(raiz());
    volarPiezas(raiz(), antes);
    expect(pedidos).toEqual([]);
    volarPiezas(raiz(), { ...antes, piezas: new Map([["u~b", { x: 400, y: 0, w: 304, h: 0 }]]) });
    expect(pedidos.map((p) => [p.el.className, p.cuadros[0]])).toEqual([["tb-esc-rep", { left: "400px", width: "304px" }]]);
  });
  it("reconoce el cambio de forma por el tipo del dibujo", () => {
    const antes = leerRastro(raiz());
    expect(cambiosDeForma(antes, leerRastro(raiz()))).toEqual(new Set());
    (slot("u~a").querySelector(".tb-lam-bloque") as HTMLElement).dataset.tipo = "cruce";
    expect(cambiosDeForma(antes, leerRastro(raiz()))).toEqual(new Set(["u~a"]));
    expect(antes.letras.get("u~a")).toBe(2);
    expect([...antes.siluetas.keys()]).toEqual(["u~b"]);
  });
});

describe("la capa que sale", () => {
  it("el que va a la repisa baja a su silueta con el contenido fundido; el que no, se desvanece; el titular sale en 150", () => {
    animarSalida(document.querySelector(".capa") as HTMLElement, new Map([["u~b", CAJA]]), new Set());
    const vuelo = pedidos.find((p) => p.el === slot("u~b"));
    expect(vuelo?.cuadros[1]).toMatchObject({ left: "8px", top: "660px", width: "64px", height: "40px" });
    expect(letra("u~b")?.[1]).toBe("0.16");
    expect(pedidos.some((p) => p.el.parentElement === slot("u~b") && p.opciones.duration === 250)).toBe(true);
    expect(pedidos.find((p) => p.el === slot("u~a"))?.opciones.duration).toBe(180);
    expect(pedidos.find((p) => p.el === raiz().querySelector(".tb-esc-cab"))?.opciones.duration).toBe(150);
  });
  it("el dibujo de una forma que cambió se funde en 90 ms, quieto", () => {
    animarSalida(document.querySelector(".capa") as HTMLElement, new Map(), new Set(["u~a"]));
    expect(pedidos.find((p) => p.el === slot("u~a"))?.opciones.duration).toBe(90);
  });
  it("lo que sigue en la otra capa no se toca", () => {
    slot("u~a").setAttribute("data-oculto", "");
    animarSalida(document.querySelector(".capa") as HTMLElement, new Map(), new Set());
    expect(pedidos.some((p) => p.el === slot("u~a"))).toBe(false);
  });
});
