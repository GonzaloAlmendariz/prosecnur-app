// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { DeslizadorDeReproduccion } from "./DeslizadorDeReproduccion";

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

const nada = () => undefined;

function pintar(reproduciendo: boolean, indice: number, total = 11) {
  act(() => root.render(<DeslizadorDeReproduccion reproduciendo={reproduciendo} indice={indice} total={total} etiqueta="Formularios" onMover={nada} />));
  return host.querySelector(".mon-rgps-repro-pista")?.getAttribute("data-movimiento");
}

describe("la perilla de la reproducción en el último paso", () => {
  it("de 10 a 11 se desliza: en ese render la reproducción ya terminó, pero venía corriendo", () => {
    expect(pintar(true, 9)).toBe("paso");
    expect(pintar(true, 10)).toBe("paso");
    // useReproduccion escribe t = 1 y reproduciendo = false en el mismo render.
    expect(pintar(false, 11)).toBe("paso");
  });

  it("un render más con el mismo 11 no lo cambia a rápido (la perilla saltaba de 470.9 a 504 px)", () => {
    pintar(true, 9);
    pintar(true, 10);
    expect(pintar(false, 11)).toBe("paso");
    // useReproduccion vuelve a pintar al terminar (el cierre de la tarjeta, la vuelta de la cámara).
    expect(pintar(false, 11)).toBe("paso");
    expect(pintar(false, 11)).toBe("paso");
  });

  it("dentro de la reproducción, renders extra con el mismo índice no cambian el movimiento", () => {
    pintar(true, 3);
    expect(pintar(true, 4)).toBe("paso");
    expect(pintar(true, 4)).toBe("paso");
  });

  it("pausar, arrastrar o volver al inicio siguen siendo rápidos", () => {
    pintar(true, 6);
    expect(pintar(false, 6)).toBe("rapido");
    expect(pintar(false, 7)).toBe("rapido");
    expect(pintar(false, 11)).toBe("rapido");
    expect(pintar(true, 0)).toBe("rapido");
  });
});
