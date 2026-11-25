// @vitest-environment happy-dom
/**
 * Cifra falsa (diagnóstico del motor, 2026-11-25): al comparar una batería de varias preguntas, el gráfico decía
 * "Sin cifra. La pregunta tiene menos de 5 casos con respuesta." con cientos de casos. Un resultado con partes trae
 * arriba `base: null` y `celdas: []` por contrato; cada parte trae su base y sus celdas. Los dibujos comparados miraban
 * el resultado de arriba. Ahora la situación se decide sobre las partes, y "menos de N casos" solo cuando lo es.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { armarBateria } from "./bateria";
import { BateriaApilada } from "./BateriaApilada";
import { resultadoSinCifra } from "./sinCifra";

const PREGUNTAS: [string, string][] = [["A1_leg", "Las personas refugiadas suelen huir de su país por violencia"], ["A2_leg_inv", "Las personas refugiadas vienen por razones económicas"], ["A3_int", "Las personas refugiadas pueden integrarse"]];
const celdas = (segmentado: boolean) =>
  (segmentado ? [["1", "Sí", 37], ["2", "No", 1246]] : [[null, null, 1283]]).flatMap(([sc, se, base]) =>
    ["1", "2", "3"].map((c, i) => ({ codigo: c, etiqueta: ["De acuerdo", "Ni", "En desacuerdo"][i], segmento_codigo: sc, segmento_etiqueta: se, valor: [0.5, 0.2, 0.3][i], n: null, denominador: base, estado: "publicable" })),
  );
function conPartes(segmentado: boolean, base: number | null = 1283): Resultado {
  const r = normalizarResultado({
    medida: segmentado ? "cruce" : "frecuencia", variables: PREGUNTAS.map(([v]) => v), cruce: segmentado ? "E5_unhcr" : null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null,
    base: null, avisos: [], celdas: [],
    partes: PREGUNTAS.map(([v, e]) => ({ clave: v, etiqueta: e, resultado: { medida: segmentado ? "cruce" : "frecuencia", variables: [v], cruce: segmentado ? "E5_unhcr" : null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base, avisos: [], celdas: base === null ? [] : celdas(segmentado) } })),
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

describe("la situación de un resultado con partes", () => {
  it("con partes publicables no hay Sin cifra, aunque arriba la base sea nula", () => {
    expect(resultadoSinCifra(conPartes(true))).toBeNull();
  });
  it("si todas las partes van sin cifra, se dice con la causa de una parte", () => {
    expect(resultadoSinCifra(conPartes(true, null))?.variables).toEqual(["A1_leg"]);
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

it("la batería comparada dibuja sus barras y no dice Sin cifra", () => {
  const bloque = bloqueDePrueba("escala", { variables: PREGUNTAS.map(([v]) => v), cruce: "E5_unhcr" });
  const cruce = conPartes(true);
  const b = armarBateria(cruce, conPartes(false), bloque, { insuficiente: 30 }, {});
  if (!b) throw new Error("sin batería");
  act(() => root.render(<BateriaApilada bloque={bloque} carga={{ estado: "listo", resultado: cruce }} contexto={contextoDePrueba()} resaltado={null} bateria={b} />));
  const texto = host.textContent ?? "";
  expect(texto).not.toContain("Sin cifra");
  expect(texto).not.toContain("menos de 5 casos");
  expect(host.querySelectorAll(".tb-bat-fila")).toHaveLength(3);
});
