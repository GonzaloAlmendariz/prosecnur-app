// @vitest-environment happy-dom
/**
 * La cifra que cuenta no mezcla unidades (revisión metodológica del 2026-11-25, F5): de "12 casos" a "45.2 %" cambia de
 * una vez, sin pasar por "12.0 %"; entre dos porcentajes, o entre "1 caso" y "12 casos", cuenta.
 */
import { afterEach, describe, expect, it, vi } from "vitest";

import { contarHastaElNuevo, mismaUnidad, unidadDelTexto } from "./cifrasQueEsperan";

afterEach(() => vi.unstubAllGlobals());

describe("la unidad de una cifra escrita", () => {
  it("es lo que sigue al número, sin el plural", () => {
    expect(unidadDelTexto("45.2 %")).toBe("%");
    expect(unidadDelTexto("12 casos")).toBe("caso");
    expect(unidadDelTexto("1 caso")).toBe("caso");
    expect(unidadDelTexto("1,283")).toBe("");
    expect(unidadDelTexto("sin cifra")).toBeNull();
  });
  it("casos y porcentaje no son la misma unidad", () => {
    expect(mismaUnidad("12 casos", "45.2 %")).toBe(false);
    expect(mismaUnidad("31.0 %", "45.2 %")).toBe(true);
    expect(mismaUnidad("1 caso", "12 casos")).toBe(true);
  });
});

describe("al contar", () => {
  const conCuadros = () => {
    const cuadros: FrameRequestCallback[] = [];
    vi.stubGlobal("requestAnimationFrame", (f: FrameRequestCallback) => cuadros.push(f));
    vi.stubGlobal("cancelAnimationFrame", () => undefined);
    return cuadros;
  };
  it("de casos a porcentaje no pasa por una cifra intermedia: queda el texto nuevo", () => {
    const cuadros = conCuadros();
    const nodo = document.createTextNode("45.2 %");
    contarHastaElNuevo({ nodo, antes: "12 casos", ahora: "45.2 %" }, 400);
    expect(nodo.data).toBe("45.2 %");
    expect(cuadros).toHaveLength(0);
  });
  it("entre dos porcentajes empieza en el anterior y cuenta", () => {
    const cuadros = conCuadros();
    const nodo = document.createTextNode("45.2 %");
    contarHastaElNuevo({ nodo, antes: "31.0 %", ahora: "45.2 %" }, 400);
    expect(nodo.data).toBe("31.0 %");
    expect(cuadros).toHaveLength(1);
  });
});
