// @vitest-environment happy-dom
/**
 * Un bloque de la página con "Comparar por": se transforma en su versión por grupos cuando llegan sus cifras y quitar la
 * comparación lo devuelve a su forma simple, en la misma caja.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { bloqueComparado } from "../modelo/consultaComparada";
import { normalizarResultado } from "../modelo/normalizar";
import type { Resultado } from "../modelo/tipos";
import { bloqueDePrueba, contextoDePrueba } from "../bloques/pruebaDeBloques";
import { CeldaQueCompara } from "./CeldaQueCompara";

const OPCIONES: [string, string][] = [["1", "Muy de acuerdo"], ["2", "De acuerdo"], ["3", "En desacuerdo"]];
const GRUPOS: [string, string, number][] = [["1", "Mujer", 120], ["2", "Hombre", 100]];

function resultado(cruce: string | null): Resultado {
  const celdas = cruce
    ? GRUPOS.flatMap(([sc, se, base]) => OPCIONES.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: 0.2 + i / 10, n: null, denominador: base, estado: "publicable" })))
    : OPCIONES.map(([c, e], i) => ({ codigo: c, etiqueta: e, segmento_codigo: null, segmento_etiqueta: null, valor: 0.4 - i / 10, n: null, denominador: 220, estado: "publicable" }));
  const r = normalizarResultado({
    medida: cruce ? "cruce" : "frecuencia", variables: ["P1"], cruce, corte: [], ponderado: false, escala: "proporcion",
    orden_filas: "cuestionario", proporciones_suman_uno: cruce ? null : true, base: 220, avisos: [], celdas,
  }); // prettier-ignore
  if (!r) throw new Error("vacío");
  return r;
}

let raiz: Root;
let host: HTMLDivElement;
const anchos = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
const altos = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");

beforeEach(() => {
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", { configurable: true, get: () => 640 });
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", { configurable: true, get: () => 360 });
  host = document.createElement("div");
  document.body.appendChild(host);
  raiz = createRoot(host);
});
afterEach(() => {
  act(() => raiz.unmount());
  host.remove();
  if (anchos) Object.defineProperty(HTMLElement.prototype, "offsetWidth", anchos);
  if (altos) Object.defineProperty(HTMLElement.prototype, "offsetHeight", altos);
});

const original = bloqueDePrueba("barras");
const pedido = bloqueComparado(original, "sexo");
const simple = { estado: "listo" as const, resultado: resultado(null) };
const comparada = { estado: "listo" as const, resultado: resultado("sexo") };

function dibujar(comparar: string | null) {
  act(() =>
    raiz.render(
      <CeldaQueCompara
        bloque={original}
        carga={simple}
        contexto={contextoDePrueba([], { sexo: "Sexo" })}
        resaltado={null}
        comparar={comparar}
        pedido={comparar ? pedido : null}
        cargaComparada={comparar ? comparada : null}
        pregunta="Sexo"
      />,
    ),
  );
}

const lugar = () => host.querySelector<HTMLElement>(".tb-cmp-lugar");
/** El dibujo sin los ids que genera React (`useId`): cambian en cada montaje. */
const dibujoSinIds = () => host.querySelector(".tb-cmp-dibujo")?.innerHTML.replace(/:r[0-9a-z]+:/g, ":id:");

describe("CeldaQueCompara", () => {
  it("sin comparar dibuja el bloque de siempre", () => {
    dibujar(null);
    expect(lugar()?.dataset.comparado).toBeUndefined();
    expect(host.querySelector(".tb-cmp-dibujo > .tb-bloque")).not.toBeNull();
  });

  it("al comparar se dibuja por grupos y al quitarlo vuelve a su forma simple", () => {
    dibujar(null);
    const antes = dibujoSinIds();
    dibujar("sexo");
    expect(lugar()?.dataset.comparado).toBe("si");
    expect(lugar()?.dataset.cmpVariable).toBe("sexo");
    expect(JSON.parse(lugar()?.dataset.cmpGrupos ?? "[]")).toEqual(["1", "2"]);
    expect(host.textContent).toContain("Mujer");
    dibujar(null);
    expect(lugar()?.dataset.comparado).toBeUndefined();
    expect(host.textContent).not.toContain("Mujer");
    expect(dibujoSinIds()).toBe(antes);
  });

  it("mientras llegan las cifras por grupo se queda el gráfico simple", () => {
    act(() =>
      raiz.render(
        <CeldaQueCompara bloque={original} carga={simple} contexto={contextoDePrueba()} resaltado={null} comparar="sexo" pedido={pedido} cargaComparada={null} pregunta="Sexo" />,
      ),
    );
    expect(lugar()?.dataset.comparado).toBeUndefined();
    expect(lugar()?.getAttribute("aria-busy")).toBe("true");
  });

  it("con las cifras ya respondidas y sin versión por grupos, el total se ve entero y lo dice", () => {
    const casos = [
      { cargaComparada: { estado: "listo" as const, resultado: null }, nota: "Se muestra el total. No hay cifras por grupo." },
      { cargaComparada: { estado: "error" as const, mensaje: "x" }, nota: "Se muestra el total. No se pudieron calcular las cifras por grupo." },
    ];
    for (const { cargaComparada, nota } of casos) {
      act(() =>
        raiz.render(
          <CeldaQueCompara bloque={original} carga={simple} contexto={contextoDePrueba()} resaltado={null} comparar="sexo" pedido={pedido} cargaComparada={cargaComparada} pregunta="Sexo" />,
        ),
      );
      expect(lugar()?.hasAttribute("aria-busy")).toBe(false);
      expect(host.querySelector(".tb-cmp-dibujo > .tb-bloque")).not.toBeNull();
      expect(host.querySelector(".tb-cmp-nota")?.textContent).toBe(nota);
    }
    dibujar("sexo");
    expect(host.querySelector(".tb-cmp-nota")).toBeNull();
  });
});
