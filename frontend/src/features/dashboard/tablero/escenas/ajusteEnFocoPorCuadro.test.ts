// @vitest-environment happy-dom
/**
 * Al comparar en Presentar, el cambio de escena y el dibujo que le sigue en la misma tarea pedían dos ajustes enteros del
 * gráfico en foco, con decenas de layouts, antes del primer cuadro del movimiento (de 100 a 220 ms medidos el 2026-11-25).
 * En el mismo cuadro, con el mismo dibujo, el segundo no se repite; en el cuadro siguiente, o con otro dibujo, sí.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ajustarEscenaEnFoco } from "./ajusteEnFoco";

let hora = 1000;
let medidas: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  Object.defineProperty(document, "timeline", { configurable: true, value: { get currentTime() { return hora; } } });
  medidas = vi.spyOn(HTMLElement.prototype, "getBoundingClientRect");
});
afterEach(() => {
  medidas.mockRestore();
  Reflect.deleteProperty(document, "timeline");
  document.body.replaceChildren();
});

function escena(texto: string): HTMLElement {
  const raiz = document.createElement("div");
  raiz.innerHTML = `<div class="tb-esc-bloque" data-zoom-max="1.5" data-zoom-min="1" data-alto="400" data-esc-clave="u~a"><div class="tb-lam-bloque" data-tipo="barras"><article class="tb-bloque"><div class="tb-bloque-cuerpo"><ol class="tb-barras"><li class="tb-barra">${texto}</li></ol></div></article></div></div>`;
  document.body.append(raiz);
  return raiz;
}

describe("el ajuste del foco por cuadro", () => {
  it("en el mismo cuadro y con el mismo dibujo, no se repite", () => {
    const raiz = escena("Sí 40 %");
    ajustarEscenaEnFoco(raiz);
    const primero = medidas.mock.calls.length;
    expect(primero).toBeGreaterThan(0);
    ajustarEscenaEnFoco(raiz);
    expect(medidas.mock.calls.length).toBe(primero);
  });

  it("en el cuadro siguiente se vuelve a ajustar: el gráfico pudo terminar de acomodarse", () => {
    const raiz = escena("Sí 40 %");
    ajustarEscenaEnFoco(raiz);
    const primero = medidas.mock.calls.length;
    hora += 16;
    ajustarEscenaEnFoco(raiz);
    expect(medidas.mock.calls.length).toBeGreaterThan(primero);
  });

  it("con otro dibujo en el mismo cuadro, también", () => {
    const raiz = escena("Sí 40 %");
    ajustarEscenaEnFoco(raiz);
    const primero = medidas.mock.calls.length;
    const fila = raiz.querySelector(".tb-barra");
    if (fila) fila.textContent = "No 60 %";
    ajustarEscenaEnFoco(raiz);
    expect(medidas.mock.calls.length).toBeGreaterThan(primero);
  });
});
