// @vitest-environment happy-dom
/**
 * D4 de la QA de la sala (2026-11-25): el mismo foco de una dona se dibujaba distinto según cómo se llegó a él. La dona que
 * se montó mientras sus cifras cargaban no medía nunca su marco (se medía solo al montar, cuando el marco aún no existía) y
 * quedaba sin llamadas; la que llegó con cifras, con ellas. Y con llamadas, la porción chica ("Otros", 0.2 %) quedaba con su
 * cifra en la leyenda, lejos de las demás. Ahora el marco se mide cuando aparece y las cifras van todas en un solo lugar.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { cifrasAlrededor, Dona } from "./Dona";

const SEXO = resultadoDePrueba("frecuencia", 1283, [
  ["1", "Hombre", 0.499, 640, "publicable"],
  ["2", "Mujer", 0.5, 641, "publicable"],
  ["3", "Otros", 0.002, 2, "publicable"],
]);
const DOS = resultadoDePrueba("frecuencia", 1000, [
  ["1", "Sí", 0.62, 620, "publicable"],
  ["2", "No", 0.38, 380, "publicable"],
]);

/**
 * Un marco de dona de 600 x 400: con llamadas caben (`caben`). El cuerpo entero mide `anchoDelCuerpo`: de partida 440,
 * angosto, con la leyenda debajo y las cifras en las llamadas; pasado 460 la leyenda va a la derecha con su cifra.
 */
let anchoDelCuerpo = 440;
class Observador {
  constructor(private readonly f: ResizeObserverCallback) {}
  observe(el: Element) {
    Object.defineProperty(el, "clientWidth", { configurable: true, value: el.classList.contains("tb-dona") ? anchoDelCuerpo : 600 });
    Object.defineProperty(el, "clientHeight", { configurable: true, value: 400 });
    this.f([], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

let host: HTMLDivElement;
let raiz: Root;
let original: typeof ResizeObserver | undefined;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  original = globalThis.ResizeObserver;
  globalThis.ResizeObserver = Observador as unknown as typeof ResizeObserver;
  host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
  if (original) globalThis.ResizeObserver = original;
});

const dibujar = (carga: CargaDeBloque) => act(() => raiz.render(<Dona bloque={bloqueDePrueba("dona", { variables: ["P1"] })} carga={carga} contexto={contextoDePrueba()} resaltado={null} />));
const llamadas = () => [...host.querySelectorAll(".tb-dona-llamada")].map((e) => e.textContent);
/** Las cifras de la leyenda que se ven (las que repiten una llamada solo las oye el lector). */
const enLaLeyenda = () => [...host.querySelectorAll(".tb-dona-ley b:not(.tb-solo-lector)")].map((e) => e.textContent);

describe("leyenda de la dona según el ancho (ítem 16 del checklist del 2026-11-26)", () => {
  it("ancha, la leyenda va a la derecha con su cifra y no hay llamadas; angosta, las cifras van en las llamadas", () => {
    anchoDelCuerpo = 720;
    try {
      dibujar({ estado: "listo", resultado: DOS });
      expect(llamadas()).toEqual([]);
      expect(enLaLeyenda()).toHaveLength(2);
    } finally {
      anchoDelCuerpo = 440;
    }
    act(() => raiz.unmount());
    raiz = createRoot(host);
    dibujar({ estado: "listo", resultado: DOS });
    expect(llamadas()).toHaveLength(2);
    expect(enLaLeyenda()).toEqual([]);
  });
});

describe("la dona en foco se dibuja igual llegue como llegue", () => {
  it("montada mientras carga, mide su marco cuando llegan las cifras: igual que la que llegó con ellas", () => {
    dibujar({ estado: "listo", resultado: DOS });
    const conCifras = { llamadas: llamadas(), leyenda: enLaLeyenda() };
    act(() => raiz.unmount());
    raiz = createRoot(host);
    dibujar({ estado: "cargando" });
    dibujar({ estado: "listo", resultado: DOS });
    expect({ llamadas: llamadas(), leyenda: enLaLeyenda() }).toEqual(conCifras);
    expect(conCifras.llamadas).toHaveLength(2);
  });

  it("si una porción se queda sin llamada, todas las cifras van en la leyenda", () => {
    dibujar({ estado: "listo", resultado: SEXO });
    expect(llamadas()).toEqual([]);
    expect(enLaLeyenda()).toHaveLength(3);
  });

  it("regla: alrededor solo si cada fila con cifra lleva su llamada", () => {
    expect(cifrasAlrededor(["c:1", "c:2"], new Set(["c:1", "c:2"]))).toBe(true);
    expect(cifrasAlrededor(["c:1", "c:2", "c:3"], new Set(["c:1", "c:2"]))).toBe(false);
    expect(cifrasAlrededor(["c:1"], new Set(["c:1"]))).toBe(false);
  });

  it("en foco, la cifra del centro no se repite en la llamada de su porción", () => {
    const en = (resaltado: { variable: string; codigo: string } | null) =>
      act(() => raiz.render(<Dona bloque={bloqueDePrueba("dona", { variables: ["P1"] })} carga={{ estado: "listo", resultado: DOS }} contexto={contextoDePrueba()} resaltado={resaltado} />));
    en(null);
    expect(llamadas()).toHaveLength(2);
    en({ variable: "P1", codigo: "2" });
    const centro = host.querySelector(".tb-dona-centro b")?.textContent;
    expect(llamadas()).toHaveLength(1);
    expect(llamadas()).not.toContain(centro);
  });
});
