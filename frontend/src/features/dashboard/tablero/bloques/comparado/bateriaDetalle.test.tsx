// @vitest-environment happy-dom
/**
 * Batería comparada (escala de varias afirmaciones por grupos), tablero CCSS 2026: al pasar el puntero por un tramo
 * salía el recuadro gris del navegador (`title`), que tapa las filas de abajo y no deja resaltar la respuesta. Los
 * tramos llevan ahora la marca del detalle del puntero, como el cruce comparado y la escala sin comparar.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it } from "vitest";
import { normalizarResultado } from "../../modelo/normalizar";
import type { Resultado } from "../../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../pruebaDeBloques";
import { armarBateria } from "./bateria";
import { BateriaApilada } from "./BateriaApilada";

const PREGUNTAS: [string, string][] = [["D1_1", "Da lo mismo lo que se estudie"], ["D1_2", "Más que los títulos, se valoran las técnicas"]];
const celdas = (segmentado: boolean) =>
  (segmentado ? [["1", "Mujer", 216], ["2", "Hombre", 184]] : [[null, null, 400]]).flatMap(([sc, se, base]) =>
    ["1", "2", "3"].map((c, i) => ({ codigo: c, etiqueta: ["En desacuerdo", "Ni de acuerdo ni en desacuerdo", "De acuerdo"][i], segmento_codigo: sc, segmento_etiqueta: se, valor: [0.3, 0.3, 0.4][i], n: null, denominador: base, estado: "publicable" })),
  );
function conPartes(segmentado: boolean): Resultado {
  const r = normalizarResultado({
    medida: segmentado ? "cruce" : "frecuencia", variables: PREGUNTAS.map(([v]) => v), cruce: segmentado ? "sexo_marco" : null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: null,
    base: null, avisos: [], celdas: [],
    partes: PREGUNTAS.map(([v, e]) => ({ clave: v, etiqueta: e, resultado: { medida: segmentado ? "cruce" : "frecuencia", variables: [v], cruce: segmentado ? "sexo_marco" : null, corte: [], ponderado: false, escala: "proporcion", orden_filas: "cuestionario", proporciones_suman_uno: true, base: 400, avisos: [], celdas: celdas(segmentado) } })),
  }); // prettier-ignore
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

it("los tramos de la batería comparada usan el detalle del puntero y no el recuadro del navegador", () => {
  const bloque = bloqueDePrueba("escala", { variables: PREGUNTAS.map(([v]) => v), cruce: "sexo_marco" });
  const cruce = conPartes(true);
  const b = armarBateria(cruce, conPartes(false), bloque, { insuficiente: 30 }, {});
  if (!b) throw new Error("sin batería");
  act(() => root.render(<BateriaApilada bloque={bloque} carga={{ estado: "listo", resultado: cruce }} contexto={contextoDePrueba()} resaltado={null} alResaltar={() => {}} bateria={b} />));
  const zonas = [...host.querySelectorAll(".tb-tramos-tacto > span")];
  // Dos preguntas, Total y dos grupos por pregunta, tres respuestas por fila.
  expect(zonas).toHaveLength(2 * 3 * 3);
  for (const z of zonas) {
    expect(z.getAttribute("data-marca")).toBe("si");
    expect(z.hasAttribute("title")).toBe(false);
  }
});
