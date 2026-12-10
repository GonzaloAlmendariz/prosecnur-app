// @vitest-environment happy-dom
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  CifraQueCuenta,
  DURACION_DE_CUENTA_MS,
  claveDeMemoria,
  inicioAlMontar,
  olvidarCifrasVistas,
  partirCifra,
  salidaDeLaCasa,
  valorEnElInstante,
} from "./CifraQueCuenta";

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
  olvidarCifrasVistas();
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
  vi.useRealTimers();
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
    expect(renderToStaticMarkup(<CifraQueCuenta clave="x" valor={1283} />)).toBe("<span>1,283</span>");
    expect(renderToStaticMarkup(<CifraQueCuenta className="x" valor="106 %" />)).toBe('<span class="x">106 %</span>');
    expect(renderToStaticMarkup(<CifraQueCuenta valor={1283} />)).toBe("<span>1,283</span>");
  });
});

// W18 (16 nov 2026): volver a Avance › Resumen re-monta sus cifras, y contaban otra vez desde 0 cada vez.
describe("una cifra cuenta desde 0 una sola vez por sesión", () => {
  const montarYTerminar = (elemento: JSX.Element, desde = 0) => {
    act(() => root.render(elemento));
    cuadro(desde);
    cuadro(desde + DURACION_DE_CUENTA_MS);
  };
  const desmontar = () => act(() => root.render(<></>));

  test("al volver con el mismo valor aparece quieta, sin pedir cuadros", () => {
    montarYTerminar(<CifraQueCuenta clave="resumen:cuentan" valor={1283} />);
    expect(texto()).toBe("1,283");
    desmontar();
    act(() => root.render(<CifraQueCuenta clave="resumen:cuentan" valor={1283} />));
    expect(texto()).toBe("1,283");
    expect(pendientes.size).toBe(0);
  });

  test("sin clave, la memoria es el texto: la misma cifra vuelve quieta", () => {
    montarYTerminar(<CifraQueCuenta valor="106 %" />);
    desmontar();
    act(() => root.render(<CifraQueCuenta valor="106 %" />));
    expect(texto()).toBe("106 %");
    expect(pendientes.size).toBe(0);
  });

  test("con clave, si el valor cambió mientras no se veía, cuenta desde el que se vio y no desde 0", () => {
    montarYTerminar(<CifraQueCuenta clave="resumen:cuentan" valor={1200} />);
    desmontar();
    act(() => root.render(<CifraQueCuenta clave="resumen:cuentan" valor={1283} />));
    expect(texto()).toBe("1,200");
    cuadro(5000);
    cuadro(5000 + DURACION_DE_CUENTA_MS / 2);
    const intermedio = Number(texto()?.replace(/,/g, ""));
    expect(intermedio).toBeGreaterThan(1200);
    expect(intermedio).toBeLessThan(1283);
    cuadro(5000 + DURACION_DE_CUENTA_MS);
    expect(texto()).toBe("1,283");
  });

  test("una cifra nueva sigue contando desde 0 la primera vez", () => {
    montarYTerminar(<CifraQueCuenta clave="resumen:cuentan" valor={1283} />);
    desmontar();
    act(() => root.render(<CifraQueCuenta clave="resumen:meta" valor={1200} />));
    expect(texto()).toBe("0");
  });

  test("dos cifras iguales que aparecen a la vez cuentan las dos", () => {
    act(() => root.render(<><CifraQueCuenta valor={1300} /><CifraQueCuenta valor={1300} /></>));
    expect([...host.querySelectorAll("span")].map((nodo) => nodo.textContent)).toEqual(["0", "0"]);
  });

  test("las piezas de la memoria", () => {
    expect(claveDeMemoria("a", "1,283")).toBe("clave:a");
    expect(claveDeMemoria(undefined, "1,283")).toBe("texto:1,283");
    expect(inicioAlMontar(1283, undefined, "cuenta")).toBe(0);
    expect(inicioAlMontar(1283, undefined, "quieta")).toBe(1283);
    expect(inicioAlMontar(1283, 1200, "cuenta")).toBe(1200);
  });
});

// R1 (16 nov 2026): con la ventana oculta los cuadros se frenan y la captura del demo decía "323 / 800" con el valor
// en 498. Un solo cuadro y ninguno más: pasado el plazo, la cifra tiene que ser la final.
describe("la cifra termina aunque los cuadros se frenen", () => {
  test("con un solo cuadro a t = 0.1 y el reloj 600 ms adelante, se lee el valor final", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    act(() => root.render(<CifraQueCuenta valor={1283} />));
    cuadro(1000);
    cuadro(1000 + DURACION_DE_CUENTA_MS * 0.1);
    expect(texto()).not.toBe("1,283");
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(texto()).toBe("1,283");
    expect(pendientes.size).toBe(0);
  });
});
