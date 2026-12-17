// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import type { KeyboardEvent } from "react";
import { moverFocoEnArbol } from "./EstructuraInforme";

function arbol() {
  document.body.innerHTML = `
    <ul id="a">
      <li><button class="pulso-f6-nodo-cabeza">Apertura</button>
        <ul><li><button class="pulso-asa">asa</button><button class="pulso-f6-lamina" tabindex="-1">1</button></li>
            <li><button class="pulso-f6-lamina" tabindex="0">2</button></li></ul></li>
      <li><button class="pulso-f6-nodo-cabeza">Resultados</button>
        <div data-saliendo><button class="pulso-f6-lamina">oculta</button></div></li>
    </ul>`;
  const raiz = document.getElementById("a") as HTMLElement;
  const botones = Array.from(raiz.querySelectorAll<HTMLElement>("button"));
  return { raiz, botones };
}

function tecla(raiz: HTMLElement, target: HTMLElement, key: string) {
  let prevenido = false;
  moverFocoEnArbol({ key, target, currentTarget: raiz, altKey: false, ctrlKey: false, metaKey: false, shiftKey: false,
    preventDefault: () => { prevenido = true; }, stopPropagation: () => undefined } as unknown as KeyboardEvent<HTMLElement>);
  return prevenido;
}

describe("Estructura con el teclado", () => {
  it("↓ y ↑ recorren cabeceras y filas a la vista, sin pasar por el asa ni por lo que se pliega", () => {
    const { raiz, botones } = arbol();
    const [apertura, asa, l1, l2, resultados] = botones;
    tecla(raiz, apertura, "ArrowDown");
    expect(document.activeElement).toBe(l1);
    tecla(raiz, l1, "ArrowDown");
    expect(document.activeElement).toBe(l2);
    tecla(raiz, l2, "ArrowDown");
    expect(document.activeElement).toBe(resultados);
    expect(tecla(raiz, resultados, "ArrowDown")).toBe(false);
    tecla(raiz, resultados, "Home");
    expect(document.activeElement).toBe(apertura);
    expect(tecla(raiz, asa, "ArrowDown")).toBe(false);
  });
});
