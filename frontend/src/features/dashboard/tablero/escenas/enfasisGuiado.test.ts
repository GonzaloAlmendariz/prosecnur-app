// @vitest-environment happy-dom
/**
 * El énfasis guiado: al llegar a una escena con opción resaltada, las demás bajan un escalón durante el vuelo y después al
 * atenuado; la que ya estaba atenuada no se mueve; sin movimiento, nada se anima.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { ASIENTO_DEL_ENFASIS_MS, atenuada, cuadrosDelEnfasis, ESCALON_DEL_ENFASIS, marcarResaltada, seGuia } from "./enfasisGuiado";
import { DURACION_DEL_RECORRIDO_MS } from "./movimientoDelRecorrido";

describe("reglas del énfasis guiado", () => {
  it("solo se guía una opción que pasa de verse plena a verse atenuada, y solo con movimiento", () => {
    expect(seGuia(false, true, true)).toBe(true);
    expect(seGuia(true, true, true)).toBe(false);
    expect(seGuia(false, false, true)).toBe(false);
    expect(seGuia(false, true, false)).toBe(false);
    expect(atenuada(true, false)).toBe(true);
    expect(atenuada(true, true)).toBe(false);
    expect(atenuada(false, false)).toBe(false);
  });

  it("baja un escalón durante el vuelo y se asienta en el atenuado de la hoja", () => {
    const { cuadros, duracion } = cuadrosDelEnfasis(0.3);
    expect(duracion).toBe(DURACION_DEL_RECORRIDO_MS + ASIENTO_DEL_ENFASIS_MS);
    expect(cuadros[0]).toMatchObject({ opacity: 1 });
    expect(cuadros[1]).toMatchObject({ opacity: ESCALON_DEL_ENFASIS, offset: DURACION_DEL_RECORRIDO_MS / duracion });
    expect(cuadros[2]).toMatchObject({ opacity: 0.3 });
    // Si la hoja atenúa menos que el escalón, el escalón no la sobrepasa.
    expect(cuadrosDelEnfasis(0.7).cuadros[1]).toMatchObject({ opacity: 0.7 });
  });
});

describe("en la escena", () => {
  afterEach(() => {
    document.body.replaceChildren();
    document.head.querySelector("style[data-prueba]")?.remove();
  });

  function escena(): { raiz: HTMLElement; animadas: string[] } {
    const estilo = document.createElement("style");
    estilo.dataset.prueba = "";
    estilo.textContent = ".tb-esc-bloque[data-con-enfasis] [data-ancla]:not([data-lam-enf]) { opacity: 0.3; }";
    document.head.appendChild(estilo);
    const raiz = document.createElement("div");
    raiz.innerHTML = `<div class="tb-esc-bloque"><div data-ancla="1">Empleo formal</div><div data-ancla="2">Empleo informal</div><div data-ancla="3">Busca trabajo</div></div>`;
    document.body.appendChild(raiz);
    const animadas: string[] = [];
    for (const el of raiz.querySelectorAll<HTMLElement>("[data-ancla]")) {
      Object.defineProperty(el, "animate", { configurable: true, value: vi.fn(() => (animadas.push(el.dataset.ancla ?? ""), {} as Animation)) });
      Object.defineProperty(el, "getAnimations", { configurable: true, value: () => [] });
    }
    return { raiz, animadas };
  }

  it("al llegar con la opción del titular, las demás se guían y la resaltada queda plena", () => {
    const { raiz, animadas } = escena();
    marcarResaltada(raiz, "1", true);
    expect(raiz.querySelector('[data-ancla="1"]')?.hasAttribute("data-lam-enf")).toBe(true);
    expect(animadas).toEqual(["2", "3"]);
  });

  it("lo ya atenuado no vuelve a moverse (sin parpadeos al redibujar) y sin movimiento nada se anima", () => {
    const { raiz, animadas } = escena();
    marcarResaltada(raiz, "1", true);
    animadas.length = 0;
    marcarResaltada(raiz, "1", true);
    expect(animadas).toEqual([]);
    const otra = escena();
    marcarResaltada(otra.raiz, "1", false);
    expect(otra.animadas).toEqual([]);
  });
});
