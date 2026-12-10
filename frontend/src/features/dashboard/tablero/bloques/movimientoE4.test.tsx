// @vitest-environment happy-dom
/**
 * Movimiento de los bloques (etapa E4, diseño, sección 6): al cambiar el filtro
 * cada barra, tramo, cifra y punto conserva su nodo y pasa del valor anterior al
 * nuevo con transform, sin desmontarse ni volver a cero; las filas que cambian
 * de puesto se desplazan desde su lugar anterior; con movimiento reducido nada
 * se anima.
 */
import { act, type JSX } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { BloqueProps, CargaDeBloque, ContextoDeBloque } from "../modelo/contratoVista";
import { ESPACIO_PORCENTAJE as E } from "../modelo/formato";
import { normalizarResultado } from "../modelo/normalizar";
import type { Bloque, Resultado } from "../modelo/tipos";
import { Barras, clavesDeFilas } from "./Barras";
import { Cifra } from "./Cifra";
import { Escala } from "./Escala";
import { Lineas } from "./Lineas";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { acumulados } from "./TramosApilados";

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
  vi.restoreAllMocks();
});

const ctx = (reducido: boolean): ContextoDeBloque => ({ ...contextoDePrueba(), movimientoReducido: reducido });
const pintar = (C: (p: BloqueProps) => JSX.Element, b: Bloque, r: Resultado, contexto: ContextoDeBloque) =>
  act(() => root.render(<C bloque={b} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contexto} resaltado={null} />));
const relleno = (el: Element | null | undefined) => Number((el as HTMLElement | null)?.style.getPropertyValue("--tb-relleno"));

const barras = bloqueDePrueba("barras", { variables: ["P1"] }, { titulo: "Dónde lo vio" });
const antes = resultadoDePrueba("frecuencia", 560, [
  ["1", "Televisión", 0.6, 336, "publicable"],
  ["2", "Internet", 0.3, 168, "publicable"],
  ["3", "Radio", 0.1, 56, "publicable"],
]);
const despues = resultadoDePrueba("frecuencia", 200, [
  ["1", "Televisión", 0.2, 40, "publicable"],
  ["2", "Internet", 0.7, 140, "publicable"],
  ["3", "Radio", 0.1, 20, "publicable"],
]);

describe("barras al cambiar el filtro", () => {
  it("cada fila conserva su relleno y cambia su escala, sin desmontarse", () => {
    pintar(Barras, barras, antes, ctx(false));
    const tv = host.querySelector(".tb-barra .tb-barra-relleno");
    expect(relleno(tv)).toBeCloseTo(0.6, 4);
    pintar(Barras, barras, despues, ctx(false));
    // Mismo nodo: la transición de transform va del valor anterior al nuevo.
    const tvDespues = [...host.querySelectorAll(".tb-barra")].find((f) => f.textContent?.includes("Televisión"))?.querySelector(".tb-barra-relleno");
    expect(tvDespues).toBe(tv);
    expect(relleno(tvDespues)).toBeCloseTo(0.2, 4);
  });

  it("en el ranking la fila que cambia de puesto se desplaza desde su lugar anterior; con movimiento reducido, no", () => {
    // happy-dom no hace layout: el puesto de cada fila se simula con su posición entre hermanos.
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockImplementation(function (this: HTMLElement) {
      return this.parentElement ? [...this.parentElement.children].indexOf(this) * 30 : 0;
    });
    const animar = vi.fn();
    (HTMLElement.prototype as { animate?: unknown }).animate = animar;
    const ranking = bloqueDePrueba("ranking", { variables: ["P1"] }, { titulo: "Dónde lo vio" });
    pintar(Barras, ranking, antes, ctx(false));
    pintar(Barras, ranking, despues, ctx(false));
    expect(animar).toHaveBeenCalled();
    const [cuadros] = animar.mock.calls[0] as [Keyframe[]];
    expect(String(cuadros[0].transform)).toMatch(/^translateY\(-?\d+px\)$/);
    expect(cuadros[1].transform).toBe("translateY(0)");

    animar.mockClear();
    pintar(Barras, ranking, antes, ctx(true));
    pintar(Barras, ranking, despues, ctx(true));
    expect(animar).not.toHaveBeenCalled();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it("las claves de fila son los códigos y nunca se repiten", () => {
    const c = (codigo: string | null) => ({ codigo, etiqueta: "x", segmento_codigo: null, segmento_etiqueta: null, valor: 0.1, n: 1, denominador: 10, estado: "publicable" as const, estado_crudo: null, valor_total: null, diferencia: null });
    expect(clavesDeFilas([c("1"), c("2"), c("1"), c(null)])).toEqual(["c:1", "c:2", "i:2", "i:3"]);
  });
});

describe("cifra que cuenta", () => {
  const cifra = bloqueDePrueba("cifra", { variables: ["P1"] }, { titulo: "Confía", codigo: "1" });
  const r = (v: number | null, estado = "publicable") => resultadoDePrueba("frecuencia", 1283, [["1", "Sí", v, v === null ? null : 600, estado], ["2", "No", null, null, "suprimida"]]);

  it("con movimiento reducido salta al valor nuevo y el nombre accesible es el valor final", () => {
    pintar(Cifra, cifra, r(0.4), ctx(true));
    pintar(Cifra, cifra, r(0.6), ctx(true));
    const num = host.querySelector(".tb-cifra-num .tb-cifra-cuenta");
    expect(num?.getAttribute("aria-label")).toBe(`60.0${E}%`);
    // La unidad va aparte, más chica (manual de estética, ajuste 8): la cifra entera es la del número con su unidad.
    expect(host.querySelector(".tb-cifra-num")?.textContent).toBe(`60.0${E}%`);
  });

  it("una cifra oculta no cuenta: muestra su ausencia", () => {
    pintar(Cifra, cifra, r(0.4), ctx(false));
    pintar(Cifra, cifra, r(null, "suprimida"), ctx(false));
    expect(host.querySelector(".tb-cifra-cuenta")).toBeNull();
    expect(host.querySelector(".tb-cifra-num.is-sin")).not.toBeNull();
  });
});

describe("escala al cambiar el filtro", () => {
  it("acumulados: cada tramo empieza donde terminó el anterior y no pasa del ancho de la pista", () => {
    expect(acumulados([{ proporcion: 0.2 }, { proporcion: 0 }, { proporcion: 0.5 }, { proporcion: 0.4 }])).toEqual([
      { desde: 0, hasta: 0.2 },
      { desde: 0.2, hasta: 0.2 },
      { desde: 0.2, hasta: 0.7 },
      { desde: 0.7, hasta: 1 },
    ]);
  });

  it("cada opción conserva su capa y su relleno llega al acumulado nuevo", () => {
    const escala = bloqueDePrueba("escala", { variables: ["A1"] }, { titulo: "Acuerdo" });
    const uno = resultadoDePrueba("frecuencia", 1283, [["1", "En desacuerdo", 0.3, 385, "publicable"], ["2", "De acuerdo", 0.7, 898, "publicable"]]);
    const dos = resultadoDePrueba("frecuencia", 600, [["1", "En desacuerdo", 0.5, 300, "publicable"], ["2", "De acuerdo", 0.5, 300, "publicable"]]);
    pintar(Escala, escala, uno, ctx(false));
    const capas = [...host.querySelectorAll(".tb-tramo-relleno")];
    expect(capas.map(relleno)).toEqual([0.3, 1]);
    pintar(Escala, escala, dos, ctx(false));
    const despues = [...host.querySelectorAll(".tb-tramo-relleno")];
    expect(despues[0]).toBe(capas[0]);
    expect(despues.map(relleno)).toEqual([0.5, 1]);
    // La cifra del tramo se desplaza con transform hasta el centro de su tramo nuevo.
    expect((host.querySelectorAll<HTMLElement>(".tb-tramo-cifra")[0]).style.transform).toBe("translateX(-25.000%)");
  });
});

describe("líneas al cambiar el filtro", () => {
  it("los puntos se ubican con transform y conservan su nodo", () => {
    const parte = (v: string, valores: (number | null)[]) => ({
      clave: v,
      resultado: {
        medida: "promedio", variables: [v], cruce: "M3_edu", corte: [], ponderado: false, escala: "media", orden_filas: "cruces_original", proporciones_suman_uno: null, base: 1283, avisos: [], codigos: ["1", "2", "3", "4", "5"],
        celdas: valores.map((valor, i) => ({ codigo: "promedio", etiqueta: "Promedio", segmento_codigo: String(i + 1), segmento_etiqueta: `Nivel ${i + 1}`, valor, n: 100, denominador: 100, estado: valor === null ? "suprimida" : "publicable" })),
      },
    });
    const res = (a: (number | null)[]) => {
      const r = normalizarResultado({ medida: "promedio", variables: ["A1"], cruce: "M3_edu", corte: [], ponderado: false, escala: "media", orden_filas: "consulta", proporciones_suman_uno: null, base: null, avisos: [], celdas: [], partes: [parte("A1", a)] });
      if (!r) throw new Error("vacío");
      return r;
    };
    const b = bloqueDePrueba("lineas", { medida: "promedio", variables: ["A1"], cruce: "M3_edu" }, { titulo: "Promedio" });
    pintar(Lineas, b, res([3, 3.5, 4]), ctx(false));
    const punto = host.querySelector<HTMLElement>(".tb-mueve");
    expect(punto?.style.transform).toMatch(/^translate\(/);
    expect(punto?.style.left).toBe("");
    const antesT = punto?.style.transform;
    pintar(Lineas, b, res([2, 3.5, 4]), ctx(false));
    const despues = host.querySelector<HTMLElement>(".tb-mueve");
    expect(despues).toBe(punto);
    expect(despues?.style.transform).not.toBe(antesT);
  });
});
