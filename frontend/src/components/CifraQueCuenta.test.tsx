// @vitest-environment happy-dom
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import { CifraQueCuenta, DURACION_DE_CUENTA_MS, partirCifra, salidaDeLaCasa, valorEnElInstante } from "./CifraQueCuenta";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

// Reloj simulado: cada `cuadro(ms)` corre los callbacks pendientes de rAF con ese instante.
let pendientes = new Map<number, FrameRequestCallback>();
let siguienteId = 1;
function cuadro(ahora: number) {
  const lote = [...pendientes.values()];
  pendientes = new Map();
  act(() => {
    for (const cb of lote) cb(ahora);
  });
}

let reducido = false;
let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  pendientes = new Map();
  siguienteId = 1;
  reducido = false;
  vi.stubGlobal("requestAnimationFrame", (cb: FrameRequestCallback) => {
    const id = siguienteId++;
    pendientes.set(id, cb);
    return id;
  });
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    pendientes.delete(id);
  });
  vi.spyOn(window, "matchMedia").mockImplementation((query: string) => ({
    matches: reducido && query.includes("reduce"),
    media: query,
    onchange: null,
    addListener: () => undefined,
    removeListener: () => undefined,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    dispatchEvent: () => false,
  }) as MediaQueryList);
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const texto = () => host.querySelector("span")?.textContent;

describe("la curva y el instante", () => {
  test("la curva de salida empieza en 0, termina en 1 y va por delante de la lineal", () => {
    expect(salidaDeLaCasa(0)).toBe(0);
    expect(salidaDeLaCasa(1)).toBe(1);
    expect(salidaDeLaCasa(0.25)).toBeGreaterThan(0.6);
    expect(valorEnElInstante(0, 1283, 1)).toBe(1283);
    expect(valorEnElInstante(1200, 1000, 0)).toBe(1200);
  });

  test("parte un texto con cifra en lo de antes, la cifra y lo de después", () => {
    expect(partirCifra("106 %")).toEqual({ antes: "", valor: 106, decimales: 0, agrupa: false, despues: " %" });
    expect(partirCifra("1,283")).toMatchObject({ valor: 1283, agrupa: true });
    // Las fechas y horas no cuentan: en Conexiones "9/07 07:24" contaba como "0/07", "4/07"...
    expect(partirCifra("9/07 07:24")).toBeNull();
    expect(partirCifra("09/07/26")).toBeNull();
    expect(partirCifra("15:53")).toBeNull();
    expect(partirCifra("52.6 %")).toMatchObject({ valor: 52.6, decimales: 1 });
    expect(partirCifra("Sin dato")).toBeNull();
  });
});

describe("useCuentaHacia con el reloj simulado", () => {
  test("al montar cuenta desde 0 y termina en el valor final escrito por React", () => {
    act(() => root.render(<CifraQueCuenta valor={1283} />));
    expect(texto()).toBe("0");
    cuadro(1000);
    expect(texto()).toBe("0");
    cuadro(1000 + DURACION_DE_CUENTA_MS / 4);
    const intermedio = Number(texto()?.replace(/,/g, ""));
    expect(intermedio).toBeGreaterThan(600);
    expect(intermedio).toBeLessThan(1283);
    cuadro(1000 + DURACION_DE_CUENTA_MS);
    expect(texto()).toBe("1,283");
    expect(pendientes.size).toBe(0);
  });

  test("al cambiar cuenta desde lo que se veía, no desde 0", () => {
    act(() => root.render(<CifraQueCuenta valor={1200} />));
    cuadro(0);
    cuadro(DURACION_DE_CUENTA_MS);
    expect(texto()).toBe("1,200");
    act(() => root.render(<CifraQueCuenta valor={1283} />));
    expect(texto()).toBe("1,200");
    cuadro(5000);
    cuadro(5000 + DURACION_DE_CUENTA_MS / 2);
    const intermedio = Number(texto()?.replace(/,/g, ""));
    expect(intermedio).toBeGreaterThan(1200);
    expect(intermedio).toBeLessThan(1283);
    cuadro(5000 + DURACION_DE_CUENTA_MS);
    expect(texto()).toBe("1,283");
  });

  test("quieta al montar: la insignia aparece con su valor y sólo cuenta cuando cambia", () => {
    act(() => root.render(<CifraQueCuenta valor="106 %" alMontar="quieta" />));
    expect(texto()).toBe("106 %");
    expect(pendientes.size).toBe(0);
    act(() => root.render(<CifraQueCuenta valor="110 %" alMontar="quieta" />));
    expect(texto()).toBe("106 %");
    cuadro(0);
    cuadro(DURACION_DE_CUENTA_MS);
    expect(texto()).toBe("110 %");
  });

  test("con movimiento reducido escribe el final sin pedir cuadros", () => {
    reducido = true;
    act(() => root.render(<CifraQueCuenta valor={1283} />));
    expect(texto()).toBe("1,283");
    expect(pendientes.size).toBe(0);
  });

  test("las cifras son tabulares", () => {
    act(() => root.render(<CifraQueCuenta valor={7} />));
    expect(host.querySelector("span")?.style.fontVariantNumeric).toBe("tabular-nums");
  });

  test("en el servidor se pinta el valor final, sin atributos de más", () => {
    expect(renderToStaticMarkup(<CifraQueCuenta className="x" valor="106 %" />)).toBe('<span class="x">106 %</span>');
    expect(renderToStaticMarkup(<CifraQueCuenta valor={1283} />)).toBe("<span>1,283</span>");
  });
});
