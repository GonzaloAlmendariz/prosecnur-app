// @vitest-environment happy-dom
// G8 de la oleada de movimiento (2026-11-19). Mata: un diálogo de eliminar que desaparece de golpe, que mientras sale
// dice "¿Eliminar 0 láminas?" porque la lista ya se vació, o que deja pulsar sus botones mientras sale. La salida la
// retira Radix al terminar la animación de data-state="closed" (vistaGeneral.css); aquí se carga esa regla y se
// despacha el fin de la animación a mano, porque happy-dom no corre animaciones.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { act, createElement } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { ConfirmarEliminar } from "./ConfirmarEliminar";

const CSS_VG = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "vistaGeneral.css"), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "");

/** [selector, animación] de cada regla `[data-state="closed"]` del diálogo, fuera de movimiento reducido. */
const REGLAS_SALIDA = [...CSS_VG.split("@media (prefers-reduced-motion: reduce)")[0]!
  .matchAll(/(\.pulso-f6-vg-confirmar(?:-velo)?\[data-state="closed"\])\s*\{\s*animation:\s*([\w-]+)\s[^}]*\}/g)]
  .map((m) => [m[1]!, m[2]!] as const);

let host: HTMLDivElement;
let root: Root;
let estilo: HTMLStyleElement;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  estilo = document.createElement("style");
  // Solo las reglas de salida, con el nombre de su animación en longhand: happy-dom no lee `animation` abreviado.
  estilo.textContent = REGLAS_SALIDA.map(([sel, nombre]) => `${sel} { animation-name: ${nombre}; }`).join("\n");
  document.head.appendChild(estilo);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => { act(() => root.unmount()); host.remove(); estilo.remove(); });

const nada = () => undefined;
const pintar = (titulos: string[] | null) => act(() => root.render(createElement(ConfirmarEliminar, {
  titulos, onConfirmar: nada, onCancelar: nada, retorno: () => null,
})));
const tarjeta = () => document.body.querySelector<HTMLElement>(".pulso-f6-vg-confirmar");
const velo = () => document.body.querySelector<HTMLElement>(".pulso-f6-vg-confirmar-velo");
const fin = (el: Element, nombre: string) => act(() => {
  const e = new Event("animationend", { bubbles: true });
  Object.defineProperty(e, "animationName", { value: nombre });
  el.dispatchEvent(e);
});

describe("salida del diálogo de eliminar", () => {
  it("las reglas de salida existen y solo animan opacidad y transform", () => {
    expect(CSS_VG).toMatch(/\.pulso-f6-vg-confirmar\[data-state="closed"\]\s*\{\s*animation: pulso-f6-vg-sale var\(--motion-dur-fast\) var\(--motion-ease-out\) forwards/);
    expect(CSS_VG).toMatch(/\.pulso-f6-vg-confirmar-velo\[data-state="closed"\]\s*\{\s*animation: pulso-f6-vg-velo-sale var\(--motion-dur-fast\) var\(--motion-ease-out\) forwards/);
    expect(REGLAS_SALIDA.map(([, n]) => n).sort()).toEqual(["pulso-f6-vg-sale", "pulso-f6-vg-velo-sale"]);
    for (const nombre of ["pulso-f6-vg-sale", "pulso-f6-vg-velo-sale"]) {
      const cuerpo = CSS_VG.match(new RegExp(`@keyframes ${nombre}\\s*\\{([\\s\\S]*?)\\}\\s*\\}`))?.[1] ?? "";
      const props = [...cuerpo.matchAll(/([\w-]+)\s*:/g)].map((p) => p[1]);
      expect(props.length, nombre).toBeGreaterThan(0);
      for (const p of props) expect(["opacity", "transform"]).toContain(p);
    }
    expect(CSS_VG).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*\.pulso-f6-vg-confirmar\[data-state="closed"\]\s*\{\s*animation: none/);
  });

  it("al cerrar se queda saliendo con su texto, inerte, y se retira al terminar su animación", () => {
    pintar(["3. Edad", "4. Sexo"]);
    expect(tarjeta()?.textContent).toContain("¿Eliminar 2 láminas?");
    expect(tarjeta()?.hasAttribute("inert")).toBe(false);
    pintar(null);
    const t = tarjeta();
    expect(t).not.toBeNull();
    expect(t!.getAttribute("data-state")).toBe("closed");
    expect(t!.textContent).toContain("¿Eliminar 2 láminas?");
    expect(t!.textContent).toContain("4. Sexo");
    expect(t!.hasAttribute("inert")).toBe(true);
    // El velo sigue para absorber un segundo clic.
    expect(velo()).not.toBeNull();
    fin(t!, "pulso-f6-vg-sale");
    fin(velo()!, "pulso-f6-vg-velo-sale");
    expect(tarjeta()).toBeNull();
    expect(velo()).toBeNull();
  });
});
