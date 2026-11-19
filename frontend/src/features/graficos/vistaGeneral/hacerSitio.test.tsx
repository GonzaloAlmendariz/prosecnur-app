// @vitest-environment happy-dom
// G6 de la oleada de movimiento (2026-11-19). Mata: tarjetas que no hacen sitio mientras se arrastra, un hueco recién
// abierto que manda la marca al final de la fila (parpadeo), un gesto con movimiento reducido, y un soltado en el que la
// tarjeta apartada salta antes de viajar a su sitio.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act, createElement, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { conservaMarcaEnHueco, MARGEN_HUECO_PX, traslacionDeTransform } from "./hacerSitio";
import { useFlipTarjetas } from "./useFlipTarjetas";

const CSS_VG = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "vistaGeneral.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

describe("la marca en el hueco", () => {
  const caja = { left: 100, right: 320, top: 50, bottom: 200 };
  it("el hueco abierto a cada lado sigue siendo de la marca; más lejos o en otra altura, no", () => {
    // Gap de 12 px más 8 px de cada vecina: 28 px entre las dos.
    expect(MARGEN_HUECO_PX).toBeGreaterThanOrEqual(28);
    expect(conservaMarcaEnHueco(caja, 100 - 28, 120)).toBe(true);
    expect(conservaMarcaEnHueco(caja, 320 + 28, 120)).toBe(true);
    expect(conservaMarcaEnHueco(caja, 100 - MARGEN_HUECO_PX - 1, 120)).toBe(false);
    expect(conservaMarcaEnHueco(caja, 200, 210)).toBe(false);
  });

  it("lee la traslación de un transform computado", () => {
    expect(traslacionDeTransform("none")).toEqual({ x: 0, y: 0 });
    expect(traslacionDeTransform("matrix(1, 0, 0, 1, 8, -2)")).toEqual({ x: 8, y: -2 });
    expect(traslacionDeTransform("matrix3d(1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -8, 3, 0, 1)")).toEqual({ x: -8, y: 3 });
  });
});

describe("las vecinas se apartan (vistaGeneral.css)", () => {
  const bloque = (() => {
    const i = CSS_VG.indexOf("@media (prefers-reduced-motion: no-preference)");
    let nivel = 0;
    for (let j = CSS_VG.indexOf("{", i); j < CSS_VG.length; j += 1) {
      if (CSS_VG[j] === "{") nivel += 1;
      if (CSS_VG[j] === "}" && --nivel === 0) return CSS_VG.slice(i, j + 1);
    }
    return "";
  })();

  it("solo durante el arrastre, sin movimiento reducido, con transform y la distancia del token", () => {
    expect(bloque).toContain(".pulso-f6-vg-cuerpo.is-arrastrando .pulso-f6-vg-tarjeta.is-soltar-antes:not(.is-arrastrada)");
    expect(bloque).toContain(".pulso-f6-vg-tarjeta.is-soltar-despues:not(.is-arrastrada) + .pulso-f6-vg-tarjeta:not(.is-arrastrada)");
    expect(bloque).toContain(":has(+ .pulso-f6-vg-tarjeta.is-soltar-antes:not(.is-arrastrada))");
    expect(bloque).toMatch(/transform: translateX\(var\(--pulso-f6-vg-aparta\)\)/);
    expect(bloque).toMatch(/transform: translateX\(calc\(-1 \* var\(--pulso-f6-vg-aparta\)\)\)/);
    expect(CSS_VG).toMatch(/--pulso-f6-vg-aparta: var\(--pulso-space-2\)/);
    // Lo que transiciona dentro del bloque es opacidad, transform, sombra y borde: nada de layout.
    for (const m of bloque.matchAll(/transition:\s*([^;]+);/g)) {
      for (const parte of m[1]!.split(",")) expect(["opacity", "transform", "box-shadow", "border-color"]).toContain(parte.trim().split(/\s+/)[0]);
    }
    // Fuera del bloque sin movimiento reducido no hay regla que aparte.
    expect(CSS_VG.replace(bloque, "")).not.toMatch(/--pulso-f6-vg-aparta\)\)/);
  });
});

describe("al soltar, el recorrido parte de donde se ve la tarjeta apartada", () => {
  let host: HTMLDivElement;
  let root: Root;
  let recordar: () => void = () => undefined;
  const animadas = new Map<string, Keyframe[]>();

  function Clasificador({ orden }: { orden: string[] }) {
    const ref = useRef<HTMLDivElement>(null);
    recordar = useFlipTarjetas(ref, orden.join("|")).recordar;
    return createElement("div", { ref }, orden.map((id) => createElement("li", { key: id, "data-vg-tarjeta": id })));
  }

  beforeEach(() => {
    (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
    animadas.clear();
    // Cada tarjeta ocupa 100 px por su lugar en el DOM; su traslación en curso (style.transform) se suma a lo que se ve.
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
      const i = this.parentElement ? [...this.parentElement.children].indexOf(this) : 0;
      const x = i * 100 + traslacionDeTransform(this.style.transform || "none").x;
      return { left: x, top: 0, right: x + 90, bottom: 50, width: 90, height: 50, x, y: 0, toJSON: () => ({}) };
    });
    HTMLElement.prototype.animate = function (this: HTMLElement, cuadros: Keyframe[]) {
      if (cuadros[0] && "transform" in cuadros[0]) animadas.set(this.dataset.vgTarjeta ?? "", cuadros);
      return {} as Animation;
    } as unknown as typeof HTMLElement.prototype.animate;
    host = document.createElement("div");
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(() => { act(() => root.unmount()); host.remove(); vi.restoreAllMocks(); });

  it("la tarjeta apartada 8 px viaja desde ahí, sin salto", () => {
    act(() => root.render(createElement(Clasificador, { orden: ["a", "b", "c"] })));
    const b = host.querySelector<HTMLElement>('[data-vg-tarjeta="b"]')!;
    // Marca "antes de b": b se apartó 8 px a la derecha (y a, a la izquierda) mientras se arrastraba c.
    b.style.transform = "matrix(1, 0, 0, 1, 8, 0)";
    act(() => recordar());
    act(() => root.render(createElement(Clasificador, { orden: ["a", "c", "b"] })));
    // b se veía en 108 y su sitio nuevo es 200: parte 92 px a la izquierda de su sitio, no 100 ni 108.
    expect(animadas.get("b")?.[0]).toEqual({ transform: "translate(-92px, 0px)" });
    expect(animadas.get("c")?.[0]).toEqual({ transform: "translate(100px, 0px)" });
  });
});
