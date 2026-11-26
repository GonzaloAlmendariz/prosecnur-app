// @vitest-environment happy-dom
/**
 * Barrido de escenas (2026-11-25): tres reglas que la matriz de formas no miraba.
 * - Las líneas superpuestas piden ancho: en "Tres en fila" (361) las cifras de su tabla se pisaban.
 * - El radar superpuesto pide un dibujo legible: con pocos ejes de nombre largo en "Un gráfico" quedaba de unos 90 px.
 * - Un panel comparado no se vacía: si no caben todos, se dejan fuera paneles enteros y se nombran.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { dejarFueraLoQueNoCabe } from "./ajuste";
import { automatica, causaDe, diametroDeRadar, LUGARES, type ContextoDeForma } from "./formaComparada";

const caja = (w: number, h: number) => ({ x: 0, y: 0, left: 0, top: 0, right: w, bottom: h, width: w, height: h, toJSON: () => ({}) }) as DOMRect;
const lineas = (w: number): ContextoDeForma => ({ tipo: "lineas", g: 3, k: 5, w, h: 436, letras: [8, 8, 8] });
const radar = (o: Partial<ContextoDeForma>): ContextoDeForma => ({ tipo: "radar", g: 3, k: 5, w: LUGARES.uno.w, h: LUGARES.uno.h, letras: [8, 8, 8], items: 3, opLetras: 40, palabraOp: 9, ...o });

describe("líneas superpuestas: piden ancho", () => {
  it("en 361 no se eligen y dicen su causa", () => {
    expect(automatica(lineas(361)).forma).not.toBe("superpuestas");
    expect(causaDe("superpuestas", lineas(361))).toBe("No caben en este ancho.");
  });
  it("en 548 y en el foco siguen eligiéndose", () => {
    expect(automatica(lineas(548)).forma).toBe("superpuestas");
    expect(automatica(lineas(LUGARES.foco.w)).forma).toBe("superpuestas");
    expect(causaDe("superpuestas", lineas(548))).toBeNull();
  });
});

describe("radar superpuesto: el dibujo debe ser legible", () => {
  it("tres ejes de nombre largo en un gráfico: no se elige y dice su causa", () => {
    expect(diametroDeRadar(radar({}))).toBeLessThan(120);
    expect(automatica(radar({})).forma).not.toBe("superpuestas");
    expect(causaDe("superpuestas", radar({}))).toBe("No caben en este ancho.");
  });
  it("cinco ejes en el mismo lugar, y tres en el foco, sí", () => {
    expect(automatica(radar({ items: 5 })).forma).toBe("superpuestas");
    expect(automatica(radar({ w: LUGARES.foco.w, h: LUGARES.foco.h })).forma).toBe("superpuestas");
  });
});

describe("un panel comparado no se vacía", () => {
  it("deja fuera paneles enteros, nunca las filas de un panel, y los nombra sin pegar su cifra", () => {
    const cuerpo = document.createElement("div");
    cuerpo.className = "tb-bloque-cuerpo";
    const panel = (n: string, i: number) =>
      `<section class="tb-paneles-panel" data-cmp-panel="${i}"><header class="tb-paneles-cab"><b class="tb-paneles-nombre">${n}</b><small>10 casos</small></header><div class="tb-paneles-cuerpo"><ol class="tb-cruce">${["Sí", "No"].map((t) => `<li class="tb-cruce-fila"><span class="tb-cruce-rot"><span class="tb-cruce-nombre">${t}</span><small>254 casos</small></span></li>`).join("")}</ol></div></section>`;
    cuerpo.innerHTML = `<div class="tb-paneles is-de-bloques">${["Total", "Lima Norte", "Lima Sur", "Lima Este"].map(panel).join("")}</div>`;
    const paneles = [...cuerpo.querySelectorAll<HTMLElement>(".tb-paneles-panel")];
    Object.defineProperty(cuerpo, "offsetHeight", { get: () => 100 });
    cuerpo.getBoundingClientRect = () => caja(300, 100);
    paneles.forEach((p) => (p.getBoundingClientRect = () => caja(300, 60 * (paneles.filter((x) => x.dataset.fuera !== "si").indexOf(p) + 1))));
    dejarFueraLoQueNoCabe(cuerpo, []);
    expect(cuerpo.querySelectorAll(".tb-cruce-fila[data-fuera]").length).toBe(0);
    expect(paneles.filter((p) => p.dataset.fuera !== "si").map((p) => p.dataset.cmpPanel)).toEqual(["0"]);
    expect(cuerpo.dataset.quedan).toBe("3");
    expect(cuerpo.dataset.cuales).toBe(": Lima Norte, Lima Sur, Lima Este");
  });
});

describe("hoja de la escena", () => {
  const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../vista/laminas.css"), "utf8");
  it("el marco de la tabla no lleva degradados de desplazamiento y el panel que sale deja la rejilla", () => {
    expect(hoja).toMatch(/\.tb-lam \.tb-lam-bloque \.tb-tabla-marco \{\s*background: none;/);
    expect(hoja).toMatch(/\.tb-paneles-panel\[data-fuera="si"\] \{\s*display: none;/);
    expect(hoja).toMatch(/\[data-quedan\]:has\(\.tb-paneles-panel\[data-fuera="si"\]\)::after \{\s*position: static;/);
  });
});
