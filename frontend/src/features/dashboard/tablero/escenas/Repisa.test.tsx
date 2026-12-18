// @vitest-environment happy-dom
/**
 * La repisa del gráfico en foco dice qué es y lo que hace cada pieza (pedido del 2026-12-18: la fila bajo la base "no se
 * entiende" y "esa miniatura no se ve bien"): rótulo a la vista, el nombre como botón de ampliar, "Ver los dos" con su
 * texto y ninguna silueta dibujada.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { lugarDelRotuloDeRepisa, lugarEnRepisa, REPISA } from "./disposicion";
import { Repisa, ROTULO_DE_REPISA, VER_LOS_DOS, type PiezaDeRepisa } from "./Repisa";

let host: HTMLDivElement;
let root: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const PIEZAS: PiezaDeRepisa[] = [{ clave: "b2", nombre: "Gestión de la Unidad (Sexo: Hombre)", tipo: "barras" }];

describe("repisa del gráfico en foco", () => {
  it("dice qué es, cada pieza nombra su acción y no dibuja miniaturas", () => {
    const alFoco = vi.fn();
    const alLado = vi.fn();
    act(() => root.render(<Repisa piezas={PIEZAS} alFoco={alFoco} alLado={alLado} />));
    expect(host.querySelector(".tb-esc-rep-rotulo")?.textContent).toBe(ROTULO_DE_REPISA);
    expect(host.querySelector(".tb-esc-repisa")?.getAttribute("aria-label")).toBe(ROTULO_DE_REPISA);
    const ampliar = host.querySelector<HTMLButtonElement>(".tb-esc-rep-foco");
    expect(ampliar?.getAttribute("aria-label")).toBe("Ampliar: Gestión de la Unidad (Sexo: Hombre)");
    const lado = host.querySelector<HTMLButtonElement>(".tb-esc-rep-lado");
    expect(lado?.textContent).toBe(VER_LOS_DOS);
    // Sin silueta: el lugar del vuelo es el ícono de ampliar, sin rectángulos de barras.
    expect(host.querySelector(".tb-esc-rep-lugar rect")).toBeNull();
    act(() => ampliar?.click());
    act(() => lado?.click());
    expect(alFoco).toHaveBeenCalledWith("b2");
    expect(alLado).toHaveBeenCalledWith("b2");
  });

  it("el rótulo queda a la izquierda de la primera pieza, sin salirse del marco, con una, dos o tres piezas", () => {
    for (const n of [1, 2, 3]) {
      const r = lugarDelRotuloDeRepisa(n);
      expect(r.x + r.w + REPISA.hueco, String(n)).toBe(lugarEnRepisa(0, n).x);
      expect(r.x, String(n)).toBeGreaterThanOrEqual(72);
    }
  });
});
