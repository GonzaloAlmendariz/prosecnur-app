// @vitest-environment happy-dom
// H6 de la oleada 5: la pregunta en la que abre Frecuencias tiene que quedar a la vista en la lista.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ListaDePreguntas } from "./ListaDePreguntas";
import { opcionesParaLlevarALaVista } from "./llevarALaVista";
import type { GrupoDePreguntas } from "./preguntasModelo";

const GRUPOS: GrupoDePreguntas[] = [{
  clave: "general",
  nombre: "General",
  preguntas: Array.from({ length: 30 }, (_, i) => ({ variable: `p${i}`, codigo: `p${i}`, etiqueta: `Pregunta ${i}` })),
}];

let host: HTMLDivElement;
let root: Root;
const llamadas: Array<{ texto: string; opciones: unknown }> = [];

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  llamadas.length = 0;
  vi.spyOn(HTMLElement.prototype, "scrollIntoView").mockImplementation(function (this: HTMLElement, opciones?: boolean | ScrollIntoViewOptions) {
    llamadas.push({ texto: this.textContent ?? "", opciones });
  });
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.restoreAllMocks();
});

const lista = (elegida: string | null, leyendo = false) => (
  <ListaDePreguntas pestana="frecuencias" grupos={GRUPOS} elegida={elegida} leyendo={leyendo} onElegir={() => undefined} />
);

describe("la elegida a la vista en la lista de preguntas", () => {
  it("al montar lleva a la vista la pregunta elegida, sin animar", () => {
    act(() => root.render(lista("p24")));
    expect(llamadas).toHaveLength(1);
    expect(llamadas[0].texto).toContain("Pregunta 24");
    expect(llamadas[0].opciones).toEqual({ block: "nearest", inline: "nearest", behavior: "auto" });
  });

  it("cuando la lista llega después de la elegida, la lleva a la vista al llegar", () => {
    act(() => root.render(lista("p24", true)));
    expect(llamadas).toHaveLength(0);
    act(() => root.render(lista("p24")));
    expect(llamadas.map((l) => l.texto)).toEqual([expect.stringContaining("Pregunta 24")]);
  });

  it("otra elegida después se desplaza suave, y sin animar con movimiento reducido", () => {
    act(() => root.render(lista("p2")));
    act(() => root.render(lista("p20")));
    expect(llamadas.at(-1)?.opciones).toMatchObject({ behavior: "smooth" });
    expect(opcionesParaLlevarALaVista(false, true).behavior).toBe("auto");
  });

  it("sin elegida no mueve nada", () => {
    act(() => root.render(lista(null)));
    expect(llamadas).toHaveLength(0);
  });
});
