// @vitest-environment happy-dom
/**
 * Zoom del lienzo: cada botón se pulsa y cambia la escala que se ve. "Ajustar al ancho" solo queda marcado mientras
 * rige y se suelta al acercar o alejar; "Página entera" achica una página alta y se deshabilita si la página ya cabe.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ControlDeZoom } from "./ControlDeZoom";
import type { MedidasDelLienzo } from "./escala";
import { useZoomDelLienzo } from "./useZoomDelLienzo";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let raiz: Root;
let contenedor: HTMLDivElement;

beforeEach(() => {
  contenedor = document.createElement("div");
  document.body.appendChild(contenedor);
  raiz = createRoot(contenedor);
  useZoomDelLienzo.setState({ modo: "ancho", nivel: 1 });
});

afterEach(() => {
  act(() => raiz.unmount());
  document.body.innerHTML = "";
});

/** Lienzo de 840 px útiles: al ancho, 70 %. */
const ALTA: MedidasDelLienzo = { anchoUtil: 840, altoUtil: 600, altoPagina: 1800 };
const CORTA: MedidasDelLienzo = { anchoUtil: 840, altoUtil: 600, altoPagina: 600 };

function pintar(medidas: MedidasDelLienzo) {
  act(() => raiz.render(<ControlDeZoom medidas={medidas} />));
}
const boton = (nombre: string) => contenedor.querySelector<HTMLButtonElement>(`button[aria-label="${nombre}"]`)!;
const valor = () => contenedor.querySelector("output")?.textContent;
const pulsar = (nombre: string) => act(() => boton(nombre).click());

describe("ControlDeZoom", () => {
  it("Ajustar al ancho vuelve a llenar el ancho y solo queda marcado mientras rige", () => {
    pintar(ALTA);
    expect(valor()).toBe("70 %");
    expect(boton("Ajustar al ancho").getAttribute("aria-pressed")).toBe("true");

    pulsar("Alejar");
    expect(valor()).toBe("67 %");
    expect(boton("Ajustar al ancho").getAttribute("aria-pressed")).toBe("false");

    pulsar("Ajustar al ancho");
    expect(valor()).toBe("70 %");
    expect(boton("Ajustar al ancho").getAttribute("aria-pressed")).toBe("true");
  });

  it("Página entera achica una página alta hasta que cabe y suelta Ajustar al ancho", () => {
    pintar(ALTA);
    expect(boton("Página entera").disabled).toBe(false);

    pulsar("Página entera");
    expect(valor()).toBe("33 %");
    expect(boton("Página entera").getAttribute("aria-pressed")).toBe("true");
    expect(boton("Ajustar al ancho").getAttribute("aria-pressed")).toBe("false");
  });

  it("Página entera se deshabilita cuando la página ya cabe al ancho", () => {
    pintar(CORTA);
    expect(boton("Página entera").disabled).toBe(true);
    expect(valor()).toBe("70 %");
  });
});
