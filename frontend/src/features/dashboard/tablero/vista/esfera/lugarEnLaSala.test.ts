// @vitest-environment happy-dom
/**
 * Lo que la esfera no tapa en la sala: todo texto a la vista del gráfico cuenta por su tinta como un mando (los rótulos de
 * las filas, las cifras, las celdas de una tabla, el nombre del gráfico y su base), y las marcas sin texto (una barra, un
 * punto) como dato. Lo que solo oye el lector de pantalla no ocupa lugar.
 *
 * happy-dom no calcula medidas: cada elemento dice la suya en `data-r="x,y,ancho,alto"` y la tinta de un texto es la caja
 * de su elemento.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { obstaculosDeLaSala } from "./lugarEnLaSala";

const rect = (el: Element | null): DOMRect => {
  const [x, y, w, h] = (el?.getAttribute("data-r") ?? "0,0,0,0").split(",").map(Number);
  return { x, y, width: w, height: h, left: x, top: y, right: x + w, bottom: y + h, toJSON: () => ({}) } as DOMRect;
};

let sala: HTMLElement;

beforeEach(() => {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    return rect(this);
  });
  // La tinta de un texto: la caja del elemento que lo contiene.
  Range.prototype.getClientRects = function (this: Range) {
    const n = this.startContainer;
    const el = n.nodeType === 3 ? n.parentElement : (n as Element);
    const r = rect(el);
    return (r.width > 0 ? [r] : []) as unknown as DOMRectList;
  };
  sala = document.createElement("section");
  sala.className = "tb-pres";
  sala.innerHTML = `
    <div class="tb-pres-ctl" data-r="100,560,800,40"></div>
    <div class="tb-pres-lamina is-escena">
      <div class="tb-esc-capa is-saliendo"><div class="tb-esc"><div class="tb-esc-bloque"><span data-r="0,0,50,10">De la escena que sale</span></div></div></div>
      <div class="tb-esc-capa"><div class="tb-esc">
        <div class="tb-esc-hilo" data-r="60,20,300,20">Escena 3</div>
        <p class="tb-esc-rot" data-r="60,90,400,16">¿Cuál describe mejor su situación laboral actual?</p>
        <div class="tb-esc-bloque" data-esc-clave="u~b_lab">
          <div class="tb-puntos-fila">
            <span class="tb-puntos-rot" data-r="60,140,90,14">Empleo formal</span>
            <span class="tb-puntos-eje"><i class="tb-puntos-punto" data-marca="si" data-r="300,142,10,10"></i></span>
            <span class="tb-puntos-cifra" data-r="700,140,46,14"><span data-r="700,140,30,14">42</span><span data-r="730,140,16,14">.6 %</span></span>
          </div>
          <div class="tb-barra" data-marca="si" data-r="60,180,700,24">
            <span class="tb-barra-rot" data-r="60,180,200,24"><span data-r="60,185,96,14">Busca trabajo</span></span>
            <span class="tb-barra-pista" data-r="270,180,400,24"><i class="tb-barra-relleno" data-r="270,180,60,24"></i></span>
            <b class="tb-barra-valor" data-r="700,185,40,14">6.0 %</b>
          </div>
          <table class="tb-tabla-cmp"><tbody><tr><th data-r="60,230,90,14">Hombre</th><td data-r="700,230,46,14">40.8 %</td></tr></tbody></table>
          <div class="tb-solo-lector"><table><tbody><tr><td data-r="0,0,1,1">Tabla para el lector</td></tr></tbody></table></div>
          <p hidden data-r="60,260,200,14">Plegado</p>
        </div>
        <p class="tb-esc-base" data-r="60,300,160,14">Base: 1,283 casos.</p>
      </div></div>
    </div>`;
  document.body.appendChild(sala);
});

afterEach(() => {
  sala.remove();
  vi.restoreAllMocks();
});

const en = (l: ReturnType<typeof obstaculosDeLaSala>, x: number, y: number) => l.filter((o) => o.x === x && o.y === y);

describe("lo que la esfera no tapa", () => {
  it("el rótulo de una fila y su cifra son mandos, por su tinta", () => {
    const l = obstaculosDeLaSala(sala);
    expect(en(l, 60, 140)).toEqual([{ x: 60, y: 140, w: 90, h: 14, tipo: "control" }]);
    // La cifra, en sus dos partes (entera y decimal).
    expect(en(l, 700, 140)).toEqual([{ x: 700, y: 140, w: 30, h: 14, tipo: "control" }]);
    expect(en(l, 730, 140)).toEqual([{ x: 730, y: 140, w: 16, h: 14, tipo: "control" }]);
  });

  it("el rótulo de una barra cuenta por su texto, no por su caja: el blanco a su derecha queda libre", () => {
    const l = obstaculosDeLaSala(sala);
    expect(en(l, 60, 185)).toEqual([{ x: 60, y: 185, w: 96, h: 14, tipo: "control" }]);
    expect(l.some((o) => o.x === 60 && o.y === 180 && o.w === 200)).toBe(false);
    expect(en(l, 700, 185)).toEqual([{ x: 700, y: 185, w: 40, h: 14, tipo: "control" }]);
  });

  it("las celdas y cabeceras de una tabla, el nombre del gráfico y su base, también", () => {
    const l = obstaculosDeLaSala(sala);
    for (const [x, y] of [[60, 230], [700, 230], [60, 90], [60, 300]]) expect(en(l, x, y).map((o) => o.tipo)).toEqual(["control"]);
  });

  it("una barra o un punto sin texto es dato: ahí sí puede abrirse", () => {
    const l = obstaculosDeLaSala(sala);
    expect(en(l, 300, 142)).toEqual([{ x: 300, y: 142, w: 10, h: 10, tipo: "dato" }]);
    expect(en(l, 270, 180)).toEqual([{ x: 270, y: 180, w: 60, h: 24, tipo: "dato" }]);
  });

  it("lo que solo oye el lector de pantalla, lo plegado y la escena que sale no cuentan", () => {
    const l = obstaculosDeLaSala(sala);
    expect(en(l, 0, 0)).toEqual([]);
    expect(en(l, 60, 260)).toEqual([]);
  });

  it("la barra y los mandos del marco siguen siendo mandos por su caja", () => {
    const l = obstaculosDeLaSala(sala);
    expect(l).toContainEqual({ x: 100, y: 560, w: 800, h: 40, tipo: "control" });
    expect(l).toContainEqual({ x: 60, y: 20, w: 300, h: 20, tipo: "control" });
  });
});
