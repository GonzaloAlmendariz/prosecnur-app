// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { apartarLeyendas, CLASE_APARTADA, desvioDeLaLeyenda } from "./leyendaAUnLado";

const grafico = { x: 100, y: 100, w: 600, h: 400 };

describe("la leyenda se hace a un lado del panel de la lista", () => {
  it("si el panel no la toca, no se mueve", () => {
    expect(desvioDeLaLeyenda({ x: 120, y: 110, w: 200, h: 20 }, { x: 500, y: 300, w: 150, h: 120 }, grafico)).toBeNull();
  });

  it("el panel tapa el final de la leyenda: se corre a la izquierda lo justo, con aire, sin salir del gráfico", () => {
    const ley = { x: 300, y: 110, w: 300, h: 20 };
    const panel = { x: 520, y: 100, w: 160, h: 200 };
    const d = desvioDeLaLeyenda(ley, panel, grafico);
    expect(d).toEqual({ dx: 520 - 8 - 600, dy: 0 });
    expect(ley.x + (d?.dx ?? 0)).toBeGreaterThanOrEqual(grafico.x);
  });

  it("si a los lados no cabe, baja bajo el panel", () => {
    const ley = { x: 110, y: 110, w: 580, h: 20 };
    const panel = { x: 300, y: 100, w: 160, h: 60 };
    expect(desvioDeLaLeyenda(ley, panel, grafico)).toEqual({ dx: 0, dy: 160 + 8 - 110 });
  });

  it("si nada la saca del todo, deja tapado lo menos posible y no sale del gráfico", () => {
    const ley = { x: 100, y: 100, w: 600, h: 400 };
    const panel = { x: 300, y: 150, w: 100, h: 100 };
    expect(desvioDeLaLeyenda(ley, panel, grafico)).toBeNull();
  });
});

describe("en la sala", () => {
  afterEach(() => {
    document.body.innerHTML = "";
    vi.useRealTimers();
  });
  const caja = (el: Element, x: number, y: number, w: number, h: number) => {
    el.getBoundingClientRect = () => ({ left: x, top: y, width: w, height: h, right: x + w, bottom: y + h, x, y, toJSON: () => ({}) }) as DOMRect;
    Object.defineProperty(el, "offsetWidth", { value: w, configurable: true });
  };

  it("corre solo la leyenda que el panel tapa y al cerrarse la devuelve a su lugar", () => {
    vi.useFakeTimers();
    document.body.innerHTML = `<div class="tb-pres"><div class="tb-pres-lamina is-escena"><div class="tb-esc-capa">
      <div class="tb-esc-bloque" id="a"><div class="tb-dona-ley" id="tapada"></div></div>
      <div class="tb-esc-bloque" id="b"><div class="tb-escala-ley" id="libre"></div></div>
    </div></div></div>`;
    const sala = document.querySelector<HTMLElement>(".tb-pres")!;
    caja(sala, 0, 0, 1280, 800);
    caja(document.getElementById("a")!, 100, 100, 600, 400);
    caja(document.getElementById("b")!, 720, 100, 500, 400);
    const tapada = document.getElementById("tapada")!;
    const libre = document.getElementById("libre")!;
    caja(tapada, 300, 400, 300, 24);
    caja(libre, 740, 110, 300, 24);
    const devolver = apartarLeyendas(sala, { x: 520, y: 300, w: 160, h: 200 });
    expect(tapada.style.translate).toBe("-88.0px 0.0px");
    expect(tapada.classList.contains(CLASE_APARTADA)).toBe(true);
    expect(libre.style.translate).toBe("");
    devolver();
    expect(tapada.style.translate).toBe("");
    vi.runAllTimers();
    expect(tapada.classList.contains(CLASE_APARTADA)).toBe(false);
  });
});
