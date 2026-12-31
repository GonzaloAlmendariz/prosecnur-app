// @vitest-environment happy-dom
/**
 * El plano del encuadre (punto 1 de la revisión de la vista de armado): una fila por bloque,
 * con un nombre visible distinto (dos bloques de la misma pregunta se distinguen por el tipo
 * de gráfico) y el nombre completo en `title` y en el nombre accesible. Cada fila lleva el interruptor del kit,
 * que se alcanza con el teclado.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import type { Bloque, Pagina, Tablero } from "../modelo/tipos";
import { PlanoDePagina } from "./PlanoDePagina";
import { tableroDePrueba } from "./recorridosDePrueba";

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

function conDuplicado(t: Tablero): { t: Tablero; pagina: Pagina } {
  const pagina = t.paginas[0];
  const conPregunta = pagina.bloques.find((b) => b.consulta?.variables.length === 1) as Bloque;
  // El mismo bloque, como otro tipo de gráfico y montado sobre el primero en la página.
  const copia: Bloque = { ...conPregunta, id: `${conPregunta.id}_copia`, tipo: conPregunta.tipo === "dona" ? "barras" : "dona", posicion: { ...conPregunta.posicion, fila: conPregunta.posicion.fila + 1 } };
  const nueva: Pagina = { ...pagina, bloques: [...pagina.bloques, copia] };
  return { t: { ...t, paginas: [nueva, ...t.paginas.slice(1)] }, pagina: nueva };
}

describe("plano del encuadre", () => {
  it("dibuja una fila por bloque, con nombres distintos y el nombre completo en title y en el nombre accesible", () => {
    const { t, pagina } = conDuplicado(tableroDePrueba());
    const elegidos: string[] = [];
    act(() => root.render(<PlanoDePagina tablero={t} pagina={pagina} encendidos={new Set()} principal={null} alElegir={(id) => elegidos.push(id)} />));
    const fichas = [...host.querySelectorAll<HTMLElement>(".tablero-arm-plano-bloque")];
    expect(fichas.length).toBe(pagina.bloques.length);
    const visibles = fichas.map((f) => (f.textContent ?? "").toLocaleLowerCase("es"));
    expect(new Set(visibles).size).toBe(visibles.length);
    const interruptores = fichas.map((f) => f.querySelector<HTMLButtonElement>('button[role="switch"]') as HTMLButtonElement);
    const nombres = interruptores.map((b) => b.getAttribute("aria-label") ?? "");
    expect(new Set(nombres).size).toBe(nombres.length);
    fichas.forEach((f, i) => {
      expect(f.title).toBe(nombres[i]);
      expect(interruptores[i].getAttribute("aria-checked")).toBe("false");
      expect(interruptores[i].tabIndex).not.toBe(-1);
    });
    act(() => interruptores[0].click());
    const primero = [...pagina.bloques].sort((a, b) => a.posicion.fila - b.posicion.fila || a.posicion.col - b.posicion.col)[0];
    expect(elegidos).toEqual([primero.id]);
  });
});
