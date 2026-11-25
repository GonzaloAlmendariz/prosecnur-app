// @vitest-environment happy-dom
/**
 * El radar "por nivel educativo" de la página de exhibición salía "Sin cifra" en todos sus ejes (prueba con un estudio
 * real, 2026-11-25). No era protección de cifras ni falta de dato: el bloque guarda un cruce (`consulta.cruce`), el motor
 * parte cada pregunta por los grupos (todas sus celdas llevan `segmento_codigo`) y el radar buscaba la celda sin grupo,
 * que no existe. Defecto del bloque: con un cruce, el radar dibuja un contorno por grupo, con su leyenda y sus cifras.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { normalizarResultado } from "../modelo/normalizar";
import type { Resultado } from "../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";
import { Radar } from "./Radar";

const GRUPOS: [string, string, number][] = [["1", "Primaria o menos", 308], ["2", "Secundaria", 588], ["3", "Superior", 387]];
const PREGUNTAS = ["A1_leg", "A2_leg", "A3_leg", "A4_leg"];

function parte(v: string, k: number) {
  return {
    medida: "cruce", variables: [v], cruce: "M3_edu", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 1283, avisos: [],
    celdas: GRUPOS.flatMap(([sc, se, base], j) => [["3", "En desacuerdo"], ["4", "De acuerdo"]].map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: i ? 0.3 + j / 10 + k / 100 : 0.2, n: null, denominador: base, estado: "publicable" }))),
  }; // prettier-ignore
}

function resultado(): Resultado {
  const r = normalizarResultado({ ...parte("A1_leg", 0), variables: PREGUNTAS, base: null, celdas: [], partes: PREGUNTAS.map((v, k) => ({ clave: v, etiqueta: `Pregunta ${k + 1}`, resultado: parte(v, k) })) });
  if (!r) throw new Error("vacío");
  return r;
}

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

it("un radar con un cruce dibuja un contorno por grupo con sus cifras, no Sin cifra", () => {
  const bloque = bloqueDePrueba("radar", { medida: "cruce", variables: PREGUNTAS, cruce: "M3_edu" }, { codigo: "4" });
  act(() => root.render(<Radar bloque={bloque} carga={{ estado: "listo", resultado: resultado() }} contexto={contextoDePrueba()} resaltado={null} />));
  const texto = host.textContent ?? "";
  expect(texto).not.toContain("Sin cifra");
  expect(host.querySelectorAll(".tb-radar-serie[data-grupo]")).toHaveLength(3);
  expect([...host.querySelectorAll(".tb-escala-ley > li")].map((li) => li.textContent)).toEqual(["Primaria o menos", "Secundaria", "Superior"]);
  // La cifra de Superior en la primera pregunta: 30 % + 2 décimos.
  expect(texto).toMatch(/50\s%/);
});
