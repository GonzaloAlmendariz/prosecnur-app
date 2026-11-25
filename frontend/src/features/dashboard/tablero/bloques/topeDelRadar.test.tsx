// @vitest-environment happy-dom
/**
 * Tope del radar en porcentaje: el escalón (20, 40, 60, 80 o 100 %) que alcanza a la mayor cifra, con los anillos
 * rotulados; con cruce, el mismo tope para todos los grupos. Defecto visto: con cifras de 6 a 32 % el contorno quedaba
 * diminuto porque la escala iba siempre de 0 a 100.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { normalizarResultado } from "../modelo/normalizar";
import type { Resultado } from "../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { Radar } from "./Radar";
import { escalaDelRadar, rotulosDeLosAnillos, topeDelRadar } from "./topeDelRadar";

describe("topeDelRadar", () => {
  it("el menor escalón que alcanza a la mayor cifra", () => {
    expect(topeDelRadar([0.06, 0.32, 0.18])).toBe(0.4);
    expect(topeDelRadar([0.12])).toBe(0.2);
    expect(topeDelRadar([0.2])).toBe(0.2);
    expect(topeDelRadar([0.41])).toBe(0.6);
    expect(topeDelRadar([0.95])).toBe(1);
    expect(topeDelRadar([])).toBe(1);
  });
  it("en un promedio la escala es la de la pregunta", () => {
    expect(escalaDelRadar({ tipo: "promedio", min: 1, max: 5 }, [2, 3])).toEqual({ tipo: "promedio", min: 1, max: 5 });
    expect(rotulosDeLosAnillos({ tipo: "promedio", min: 1, max: 5 }, false, [0.25, 0.5, 0.75, 1]).map((x) => x.texto)).toEqual(["2", "3", "4", "5"]);
  });
  it("los anillos dicen su valor", () => {
    expect(rotulosDeLosAnillos(escalaDelRadar({ tipo: "proporcion", min: 0, max: 1 }, [0.06, 0.32]), true).map((x) => x.texto)).toEqual(["20 %", "40 %"]);
  });
});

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

const BAJAS = [0.32, 0.18, 0.06, 0.21, 0.12];
const celda = (valor: number, base: number, seg: [string, string] | null) => ({ codigo: "4", etiqueta: "Bastante", segmento_codigo: seg?.[0] ?? null, segmento_etiqueta: seg?.[1] ?? null, valor, n: Math.round(valor * base), denominador: base, estado: "publicable" });
function radar(grupos: [string, string, number][] | null, cifras = BAJAS) {
  const comun = { corte: [], ponderado: false, avisos: [], grupos: [], escala: "proporcion", orden_filas: "cuestionario", base: 1283 };
  const partes = cifras.map((v, k) => ({
    clave: `A${k + 1}`,
    etiqueta: `Pregunta ${k + 1}`,
    resultado: { ...comun, medida: grupos ? "cruce" : "frecuencia", variables: [`A${k + 1}`], cruce: grupos ? "SEG" : null, proporciones_suman_uno: null, celdas: grupos ? grupos.map(([c, e, b], j) => celda(v + j * 0.1, b, [c, e])) : [celda(v, 1283, null)] },
  }));
  const r = normalizarResultado({ ...comun, medida: grupos ? "cruce" : "frecuencia", variables: partes.map((p) => p.clave), cruce: grupos ? "SEG" : null, proporciones_suman_uno: null, celdas: [], partes }) as Resultado;
  const b = bloqueDePrueba("radar", { variables: partes.map((p) => p.clave), cruce: grupos ? "SEG" : null }, { codigo: "4" });
  act(() => root.render(<Radar bloque={b} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} />));
}
const anillos = () => [...host.querySelectorAll(".tb-radar-anillo-rot")].map((x) => x.textContent?.replace(/[  ]/g, " "));
/** Distancia al centro (50, 50) del vértice más lejano, en unidades del dibujo (radio 38). */
const alcance = (sel: string) => Math.max(...[...host.querySelectorAll(sel)].map((c) => Math.hypot(Number(c.getAttribute("cx")) - 50, Number(c.getAttribute("cy")) - 50)));

it("con cifras de 6 a 32 %, el radar va a 40 % y la mayor llega casi al borde", () => {
  radar(null);
  expect(anillos()).toEqual(["20 %", "40 %"]);
  expect(alcance(".tb-radar-punto")).toBeCloseTo(38 * 0.8, 1);
  // La lista sigue diciendo la cifra publicada, sin escalar.
  expect(host.querySelector(".tb-radar-valores b")?.textContent?.replace(/[  ]/g, " ")).toBe("32 %");
});

it("con cruce, el mismo tope para todos los grupos: el de la mayor cifra de cualquiera", () => {
  radar([["1", "Primaria", 300], ["2", "Superior", 400]]);
  // La mayor es 0.32 + 0.1 = 0.42: el tope es 60 % para los dos grupos.
  expect(anillos()).toEqual(["30 %", "60 %"]);
  expect(alcance('[data-grupo="2"] .tb-radar-punto')).toBeCloseTo((38 * 0.42) / 0.6, 1);
  expect(alcance('[data-grupo="1"] .tb-radar-punto')).toBeCloseTo((38 * 0.32) / 0.6, 1);
});
