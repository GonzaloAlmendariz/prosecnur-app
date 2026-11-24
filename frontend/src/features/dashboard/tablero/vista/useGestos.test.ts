// @vitest-environment happy-dom
/**
 * Qué hay bajo un toque en la sala: opción, cuerpo del gráfico, lámina libre o fuera; y en foco, la opción más cercana.
 * happy-dom no calcula layout: las cajas se ponen a mano.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { bajoElToque, graficoEn, opcionCercana } from "./useGestos";

let sala: HTMLElement;
const conCaja = (el: Element, left: number, top: number, width: number, height: number) => {
  el.getBoundingClientRect = () => ({ left, top, width, height, right: left + width, bottom: top + height, x: left, y: top, toJSON: () => ({}) });
};
beforeEach(() => {
  document.body.innerHTML = `
    <section class="tb-pres"><div class="tb-pres-lamina is-escena"><div class="tb-esc-marco"><div class="tb-esc-capa">
      <h2 class="tb-esc-titular">Titular</h2>
      <div class="tb-esc-bloque is-vivo is-enfocable" data-esc-clave="u~a">
        <span class="tb-esc-bloque-cab"><span class="tb-esc-rot">Enunciado</span></span>
        <div class="tb-lam-bloque"><article class="tb-bloque"><ol class="tb-barras">
          <li class="tb-barra" data-marca="si" data-ancla="1" tabindex="0"><span class="tb-barra-rot">Uno</span><span class="tb-barra-pista"></span></li>
          <li class="tb-barra" data-marca="si" data-ancla="2" tabindex="0"><span class="tb-barra-rot">Dos</span></li>
        </ol></article></div>
      </div>
      <div class="tb-esc-repisa"><button class="tb-esc-rep">Otro</button></div>
    </div></div></div><div class="tb-pres-ctl"><button>Siguiente</button></div></section>`;
  sala = document.querySelector(".tb-pres") as HTMLElement;
  const slot = q(".tb-esc-bloque");
  conCaja(slot, 100, 100, 600, 400);
  conCaja(q(".tb-esc-bloque-cab"), 100, 100, 600, 30);
  conCaja(q(".tb-bloque"), 100, 140, 600, 260);
  conCaja(q("[data-ancla='1']"), 100, 150, 600, 40);
  conCaja(q("[data-ancla='2']"), 100, 250, 600, 40);
});
afterEach(() => {
  document.body.innerHTML = "";
});
const q = (s: string) => sala.querySelector(s) as HTMLElement;
const bajo = (s: string, x: number, y: number, nivel: "guion" | "escena" | "foco") => bajoElToque(sala, q(s), x, y, nivel);

describe("qué hay bajo un toque", () => {
  it("el rótulo o la barra de una fila es su opción, en todo nivel", () => {
    for (const n of ["guion", "escena", "foco"] as const) expect(bajo(".tb-barra-rot", 120, 170, n)).toMatchObject({ bajo: "opcion", marca: q("[data-ancla='1']") });
    expect(bajo(".tb-barra-pista", 400, 170, "guion").bajo).toBe("opcion");
  });
  it("en la escena, el hueco de la fila y el enunciado son cuerpo del gráfico; en foco, el hueco es la opción", () => {
    expect(bajo("[data-ancla='1']", 300, 170, "guion")).toEqual({ bajo: "cuerpo", marca: null, clave: "u~a" });
    expect(bajo(".tb-esc-rot", 120, 110, "guion")).toEqual({ bajo: "cuerpo", marca: null, clave: "u~a" });
    expect(bajo("[data-ancla='1']", 300, 170, "foco").bajo).toBe("opcion");
  });
  it("el cuerpo llega 12 unidades alrededor; más allá, la lámina queda libre", () => {
    expect(bajo(".tb-esc-marco", 300, 408, "guion").bajo).toBe("cuerpo");
    expect(bajo(".tb-esc-marco", 300, 450, "guion").bajo).toBe("libre");
    expect(graficoEn(sala, 300, 450)).toBeNull();
    expect(bajo(".tb-esc-titular", 120, 40, "guion").bajo).toBe("libre");
  });
  it("la repisa, la barra y lo que no es la lámina no son de la lámina", () => {
    expect(bajo(".tb-esc-rep", 500, 700, "foco").bajo).toBe("fuera");
    expect(bajo(".tb-pres-ctl button", 10, 900, "guion").bajo).toBe("fuera");
  });
  it("en foco el toque entre dos filas toma la más cercana, hasta media fila", () => {
    const slot = q(".tb-esc-bloque");
    expect(opcionCercana(slot, 300, 212)).toBe(q("[data-ancla='1']"));
    expect(opcionCercana(slot, 300, 230)).toBe(q("[data-ancla='2']"));
    expect(opcionCercana(slot, 300, 340)).toBeNull();
    expect(opcionCercana(slot, 60, 170)).toBeNull();
    expect(bajo(".tb-barras", 300, 212, "foco")).toMatchObject({ bajo: "opcion" });
    expect(bajo(".tb-barras", 300, 212, "guion")).toMatchObject({ bajo: "cuerpo" });
  });
});
