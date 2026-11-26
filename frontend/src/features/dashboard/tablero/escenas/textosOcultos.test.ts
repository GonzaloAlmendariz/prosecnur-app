// @vitest-environment happy-dom
/**
 * Restos de una transición (prueba con un estudio real, D10): un rótulo que la hoja oculta no viaja ni entra con un
 * fundido; si lo hiciera, se vería a media escena y después desaparecería.
 */
import { afterEach, describe, expect, it } from "vitest";
import { estaALaVista, ocultoPorSuHoja } from "./lecturaDelDibujo";

afterEach(() => {
  document.body.innerHTML = "";
});

function armar(html: string): HTMLElement {
  const lam = document.createElement("div");
  lam.innerHTML = html;
  document.body.appendChild(lam);
  return lam;
}

describe("lo que la hoja oculta no entra en la transición", () => {
  it("un rótulo con opacidad 0, oculto o sin caja no está a la vista; uno normal sí", () => {
    const lam = armar(`
      <ul><li><span id="a">En Lima Metropolitana</span></li></ul>
      <span id="b" style="opacity: 0">En otro país</span>
      <div style="visibility: hidden"><span id="c">En otra provincia de Lima</span></div>
      <div style="display: none"><span id="d">Callao</span></div>`);
    const el = (id: string) => lam.querySelector(`#${id}`) as HTMLElement;
    expect(estaALaVista(el("a"), lam)).toBe(true);
    expect(estaALaVista(el("b"), lam)).toBe(false);
    expect(estaALaVista(el("c"), lam)).toBe(false);
    expect(estaALaVista(el("d"), lam)).toBe(false);
    expect(ocultoPorSuHoja(el("b"))).toBe(true);
    expect(ocultoPorSuHoja(el("a"))).toBe(false);
  });

  it("lo que oculta un contenedor por encima de la lámina no cuenta: la transición ya la muestra", () => {
    const afuera = document.createElement("div");
    afuera.style.visibility = "hidden";
    document.body.appendChild(afuera);
    const lam = document.createElement("div");
    lam.innerHTML = `<span id="a">Total</span>`;
    afuera.appendChild(lam);
    lam.style.visibility = "visible";
    expect(estaALaVista(lam.querySelector("#a") as HTMLElement, lam)).toBe(true);
  });
});
