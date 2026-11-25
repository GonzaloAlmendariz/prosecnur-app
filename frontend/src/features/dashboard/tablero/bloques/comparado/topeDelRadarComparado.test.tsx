// @vitest-environment happy-dom
/**
 * Tope del radar también en el radar comparado (superpuesto y en paneles): con cifras entre 2 y 36 %, de 0 a 40 % y
 * no de 0 a 100 %, el mismo tope para el Total y todos los grupos o paneles, con el valor de los anillos escrito.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { armarBateria } from "./bateria";
import { RadarPaneles } from "./RadarPaneles";
import { RadarSuperpuesto } from "./RadarSuperpuesto";

const BAJAS = [0.32, 0.18, 0.06, 0.21, 0.12];
const norm = (x: unknown): Resultado => {
  const r = normalizarResultado(x);
  if (!r) throw new Error("vacío");
  return r;
};
const comun = { corte: [], ponderado: false, avisos: [], grupos: [], escala: "proporcion", orden_filas: "cuestionario", base: 1283 };
function armar(g: number) {
  const grupos = Array.from({ length: g }, (_, j) => [String(j + 1), `Grupo ${j + 1}`, 300] as const);
  const parte = (k: number, cruce: boolean) => ({
    clave: `A${k}`,
    resultado: {
      ...comun, medida: cruce ? "cruce" : "frecuencia", variables: [`A${k}`], cruce: cruce ? "SEG" : null, proporciones_suman_uno: !cruce,
      celdas: cruce
        ? grupos.flatMap(([sc, se, b], j) => [{ codigo: "4", etiqueta: "Bastante", segmento_codigo: sc, segmento_etiqueta: se, valor: Math.max(0.02, BAJAS[k] + (j - 1) * 0.02), n: null, denominador: b, estado: "publicable" }])
        : [{ codigo: "4", etiqueta: "Bastante", segmento_codigo: null, segmento_etiqueta: null, valor: BAJAS[k], n: null, denominador: 1283, estado: "publicable" }],
    },
  }); // prettier-ignore
  const vars = BAJAS.map((_v, k) => `A${k}`);
  const r = norm({ ...comun, medida: "cruce", variables: vars, cruce: "SEG", proporciones_suman_uno: null, celdas: [], partes: BAJAS.map((_v, k) => parte(k, true)) });
  const total = norm({ ...comun, medida: "frecuencia", variables: vars, cruce: null, proporciones_suman_uno: null, celdas: [], partes: BAJAS.map((_v, k) => parte(k, false)) });
  const original = bloqueDePrueba("radar", { variables: vars, cruce: "SEG" }, { codigo: "4" });
  const bateria = armarBateria(r, total, original, { insuficiente: 30 }, {});
  if (!bateria) throw new Error("sin batería");
  return { r, original, bateria };
}

let host: HTMLDivElement;
let raiz: Root;
beforeEach(() => {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  host = document.createElement("div");
  document.body.append(host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
});

const anillos = () => [...host.querySelectorAll(".tb-radar-anillo-rot")].map((x) => x.textContent);

it("superpuesto: de 0 a 40 %, con el valor de los anillos", () => {
  const { r, original, bateria } = armar(3);
  act(() => raiz.render(<RadarSuperpuesto bloque={original} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} bateria={bateria} />));
  expect(anillos()).toEqual(["20 %", "40 %"]);
  // El vértice de arriba del Total (32 %) cae a 0.8 del radio (38): y = 50 - 30.4.
  const total = host.querySelector('[data-cmp-poligono="total"] polygon')?.getAttribute("points") ?? "";
  expect(total.split(" ")[0]).toBe("50.00,19.60");
});

it("en paneles: el mismo tope en los cuatro, con el valor de los anillos en cada uno", () => {
  const { r, original, bateria } = armar(4);
  act(() => raiz.render(<RadarPaneles bloque={original} carga={{ estado: "listo", resultado: r }} contexto={contextoDePrueba()} resaltado={null} bateria={bateria} ancho={1100} />));
  expect(anillos()).toEqual(Array.from({ length: 4 }, () => ["20 %", "40 %"]).flat());
});
