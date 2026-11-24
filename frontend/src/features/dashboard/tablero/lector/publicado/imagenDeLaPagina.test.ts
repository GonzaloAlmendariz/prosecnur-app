// @vitest-environment happy-dom
/**
 * "Imagen de la página" desde el tablero publicado (QA desde el disco, 2026-11-24, defectos 2 y 3).
 *
 * - El anillo de la dona toma su trazo de las clases; `html-to-image` copia un `<svg>` sin sus estilos calculados y el
 *   anillo salía vacío. Al dibujar, la pintura de cada figura del SVG va en línea, y después queda como estaba.
 * - Sin fuentes web no hay nada que incrustar: no se leen las hojas de estilo, que desde el disco dejaban errores.
 * - Los logos de la cabecera van arriba de la imagen, en fila, con su proporción.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

type Visto = { trazo: string; opacidad: string; skipFonts: unknown };
const vistos: Visto[] = [];

vi.mock("html-to-image", () => ({
  toCanvas: vi.fn(async (nodo: HTMLElement, opciones: { skipFonts?: unknown }) => {
    const arco = nodo.querySelector<SVGElement>(".arco");
    vistos.push({ trazo: arco?.style.getPropertyValue("stroke") ?? "", opacidad: arco?.style.getPropertyValue("opacity") ?? "", skipFonts: opciones.skipFonts });
    return { width: 200, height: 100 };
  }),
}));

import { cajasDeLogos, imagenDeNodo } from "./ExportarImagen";

function montarDona(): { nodo: HTMLElement; arco: SVGElement } {
  const hoja = document.createElement("style");
  hoja.textContent = ".arco { stroke: rgb(8, 31, 92); opacity: 0.35; }";
  document.head.appendChild(hoja);
  const nodo = document.createElement("div");
  nodo.innerHTML = '<svg viewBox="0 0 100 100"><circle class="arco" cx="50" cy="50" r="40" fill="none" style="--tb-tono: red;"></circle></svg>';
  document.body.appendChild(nodo);
  return { nodo, arco: nodo.querySelector<SVGElement>(".arco")! };
}

afterEach(() => {
  vistos.length = 0;
  document.body.innerHTML = "";
  document.head.innerHTML = "";
  Reflect.deleteProperty(document, "fonts");
});

describe("imagen de la página", () => {
  it("el anillo de la dona llega a la imagen con su trazo, y la figura queda como estaba", async () => {
    const { nodo, arco } = montarDona();
    await imagenDeNodo(nodo, { titulo: "Panorama", pie: [] }).catch(() => undefined);
    expect(vistos).toHaveLength(1);
    expect(vistos[0].trazo).toBe("rgb(8, 31, 92)");
    expect(vistos[0].opacidad).toBe("0.35");
    expect(arco.getAttribute("style")).toBe("--tb-tono: red;");
  });

  it("sin fuentes web no lee las hojas de estilo; con fuentes, las incrusta como siempre", async () => {
    const { nodo } = montarDona();
    Object.defineProperty(document, "fonts", { value: { size: 0 }, configurable: true });
    await imagenDeNodo(nodo, { titulo: "Panorama", pie: [] }).catch(() => undefined);
    Object.defineProperty(document, "fonts", { value: { size: 2 }, configurable: true });
    await imagenDeNodo(nodo, { titulo: "Panorama", pie: [] }).catch(() => undefined);
    expect(vistos.map((v) => v.skipFonts)).toEqual([true, false]);
  });

  it("los logos van en fila con su proporción; el que no cabe o no tiene medidas queda fuera entero", () => {
    expect(cajasDeLogos([{ ancho: 562, alto: 186 }, { ancho: 1078, alto: 423 }], 800)).toEqual([
      { x: 0, ancho: (562 / 186) * 32, alto: 32 },
      { x: (562 / 186) * 32 + 14, ancho: (1078 / 423) * 32, alto: 32 },
    ]);
    expect(cajasDeLogos([{ ancho: 0, alto: 0 }, { ancho: 100, alto: 32 }, { ancho: 900, alto: 32 }], 300)).toEqual([null, { x: 0, ancho: 100, alto: 32 }, null]);
  });
});
