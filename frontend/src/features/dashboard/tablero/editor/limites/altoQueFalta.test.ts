// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";

import { altoQueMuestraTodo, bloquesRecortados } from "./altoQueFalta";

const lienzo = () => {
  const el = document.createElement("div");
  el.innerHTML = `
    <div class="tablero-celda" data-bloque="b1"><div class="tb-bloque"><div class="tb-bloque-cuerpo" data-quedan="2"><ol><li class="tb-barra"></li><li class="tb-barra" data-fuera="si"></li><li class="tb-barra" data-fuera="si"></li></ol></div></div></div>
    <div class="tablero-celda" data-bloque="b2"><div class="tb-bloque"><div class="tb-bloque-cuerpo"></div></div></div>`;
  document.body.appendChild(el);
  return el;
};
afterEach(() => { document.body.innerHTML = ""; vi.restoreAllMocks(); });

describe("ajustar el alto de un bloque que deja opciones fuera", () => {
  it("encuentra solo los bloques recortados", () => {
    expect(bloquesRecortados(lienzo())).toEqual(["b1"]);
  });

  it("mide con todas las opciones a la vista, lo pasa a filas de la rejilla y deja las marcas como estaban", () => {
    const el = lienzo();
    // Cada opción visible pide 60 px y el título con la base, 90: 270 px son 6 filas de 36 con 12 entre ellas (276 px).
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockImplementation(function (this: HTMLElement) {
      return 90 + 60 * this.querySelectorAll(".tb-barra:not([data-fuera])").length;
    });
    const antes = el.innerHTML;
    expect(altoQueMuestraTodo(el.querySelector<HTMLElement>('[data-bloque="b1"]')!)).toBe(6);
    expect(el.querySelectorAll('[data-fuera="si"]')).toHaveLength(2);
    expect(el.querySelector<HTMLElement>(".tb-bloque-cuerpo")!.dataset.quedan).toBe("2");
    expect(el.innerHTML.replaceAll(' style=""', "")).toBe(antes);
    expect(altoQueMuestraTodo(el.querySelector<HTMLElement>('[data-bloque="b2"]')!)).toBeNull();
  });
});
