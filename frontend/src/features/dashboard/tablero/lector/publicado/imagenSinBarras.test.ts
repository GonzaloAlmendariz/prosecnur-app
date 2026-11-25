// @vitest-environment happy-dom
/**
 * "Imagen de la página" con listas largas (prueba con un estudio real, R12): el PNG traía las barras de
 * desplazamiento grises y cortaba la última fila. Mientras se dibuja, cada caja que se desplaza por dentro se despliega
 * entera, sin barras ni desvanecido; al terminar queda como estaba.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

type Visto = { overflowY: string; maxHeight: string; height: string; mascara: string; barra: string; ancho: string };
const vistos: Visto[] = [];

vi.mock("html-to-image", () => ({
  toCanvas: vi.fn(async (nodo: HTMLElement) => {
    const lista = nodo.querySelector<HTMLElement>(".lista");
    const s = lista?.style;
    vistos.push({
      overflowY: s?.getPropertyValue("overflow-y") ?? "",
      maxHeight: s?.getPropertyValue("max-height") ?? "",
      height: s?.getPropertyValue("height") ?? "",
      mascara: s?.getPropertyValue("mask-image") ?? "",
      barra: s?.getPropertyValue("scrollbar-width") ?? "",
      ancho: nodo.querySelector<HTMLElement>(".ancha")?.style.getPropertyValue("overflow-x") ?? "",
    });
    return { width: 200, height: 100 };
  }),
}));

import { desplegarParaLaImagen, imagenDeNodo } from "./ExportarImagen";

function montar(): HTMLElement {
  const hoja = document.createElement("style");
  hoja.textContent = ".lista { overflow-y: auto; max-height: 300px; } .ancha { overflow-x: auto; } .quieta { overflow: hidden; }";
  document.head.appendChild(hoja);
  const nodo = document.createElement("div");
  nodo.innerHTML = '<div class="lista" style="color: red"><p>27 opciones</p></div><div class="ancha"></div><div class="quieta"></div>';
  document.body.appendChild(nodo);
  const lista = nodo.querySelector<HTMLElement>(".lista")!;
  // La lista tiene más alto del que muestra; la caja ancha cabe.
  Object.defineProperty(lista, "scrollHeight", { configurable: true, value: 900 });
  Object.defineProperty(lista, "clientHeight", { configurable: true, value: 300 });
  return nodo;
}

afterEach(() => {
  vistos.length = 0;
  document.body.innerHTML = "";
  document.head.innerHTML = "";
});

describe("imagen de la página con listas largas", () => {
  it("mientras se dibuja, la lista se despliega entera y sin barras", async () => {
    const nodo = montar();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null) as unknown as HTMLCanvasElement["getContext"];
    await imagenDeNodo(nodo, { titulo: "Información general", pie: [] }).catch(() => null);
    expect(vistos).toHaveLength(1);
    expect(vistos[0]).toMatchObject({ overflowY: "visible", maxHeight: "none", height: "auto", mascara: "none", barra: "none", ancho: "hidden" });
  });

  it("al terminar todo queda como estaba", () => {
    const nodo = montar();
    const volver = desplegarParaLaImagen(nodo);
    const lista = nodo.querySelector<HTMLElement>(".lista")!;
    expect(lista.style.getPropertyValue("max-height")).toBe("none");
    expect(nodo.querySelector<HTMLElement>(".quieta")!.getAttribute("style")).toBeNull();
    volver();
    expect(lista.getAttribute("style")).toBe("color: red");
    expect(nodo.querySelector<HTMLElement>(".ancha")!.getAttribute("style")).toBeNull();
  });
});
