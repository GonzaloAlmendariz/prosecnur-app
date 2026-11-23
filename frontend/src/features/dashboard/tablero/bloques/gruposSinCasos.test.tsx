// @vitest-environment happy-dom
/**
 * Un grupo sin casos no se dibuja fila por fila (revisión del 2026-11-23: comparar por "Si está de acuerdo, por favor
 * confirmar" dejaba bajo cada opción una barra vacía de "No" con "Sin casos"). Se nombra una vez en la leyenda; con un
 * solo grupo con casos el gráfico se ve como el de siempre y la leyenda dice la causa.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import type { Resultado } from "../modelo/tipos";
import { Cruce } from "./Cruce";
import { gruposConCasos, textoDeGruposSinCasos } from "./gruposSinCasos";
import { bloqueDePrueba, contextoDePrueba } from "./pruebaDeBloques";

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

type Grupo = [codigo: string, etiqueta: string, base: number | null];
const cruceDe = (gs: Grupo[]): Resultado => {
  const opciones: [string, string][] = [["1", "De acuerdo"], ["2", "En desacuerdo"], ["3", "Ni uno ni otro"]];
  const r = normalizarResultado({
    medida: "cruce", variables: ["A1"], cruce: "consent", corte: [], ponderado: false, escala: "proporcion", orden_filas: "cruces_cuestionario",
    proporciones_suman_uno: null, base: 1283, avisos: [],
    celdas: gs.flatMap(([sc, se, base]) => opciones.map(([c, e], i) => (base === 0
      ? { codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: null, n: 0, denominador: 0, estado: "base_insuficiente" }
      : { codigo: c, etiqueta: e, segmento_codigo: sc, segmento_etiqueta: se, valor: [0.5, 0.3, 0.2][i], n: null, denominador: base, estado: "publicable" }))),
  });
  if (!r) throw new Error("vacío");
  return r;
};
const pintar = (r: Resultado, modo: "agrupadas" | "calor" = "agrupadas") =>
  act(() => root.render(<Cruce bloque={bloqueDePrueba("cruce", { medida: "cruce", variables: ["A1"], cruce: "consent" }, { titulo: "Cruce", modo_cruce: modo })} carga={{ estado: "listo", resultado: r } as CargaDeBloque} contexto={contextoDePrueba()} resaltado={null} />));

describe("grupos sin casos", () => {
  it("el modelo separa los grupos con base cero y dice la causa una vez", () => {
    const uno = gruposConCasos(cruceDe([["1", "Sí", 1283], ["2", "No", 0]]));
    expect(uno.con.map((s) => s.etiqueta)).toEqual(["Sí"]);
    expect(textoDeGruposSinCasos(uno)).toBe("Solo hay casos en Sí. No: sin casos.");
    const tres = gruposConCasos(cruceDe([["1", "A", 400], ["2", "B", 0], ["3", "C", 300]]));
    expect(textoDeGruposSinCasos(tres)).toBe("B: sin casos.");
    // Sin base conocida se dibuja como siempre; si ninguno tiene casos, también.
    expect(gruposConCasos(cruceDe([["1", "A", null], ["2", "B", 0]])).con).toHaveLength(1);
    expect(gruposConCasos(cruceDe([["1", "A", 0], ["2", "B", 0]])).sin).toHaveLength(0);
  });

  it("barras agrupadas: el grupo sin casos no tiene barras; con uno solo con casos, una barra por opción y la causa en la leyenda", () => {
    pintar(cruceDe([["1", "Sí", 1283], ["2", "No", 0]]));
    expect(host.querySelectorAll(".tb-agrupada")).toHaveLength(3);
    expect(host.querySelectorAll(".tb-agrupada-fila")).toHaveLength(3);
    expect(host.querySelector(".tb-agrupadas")?.textContent).not.toContain("Sin casos");
    expect([...host.querySelectorAll(".tb-escala-ley > li")].map((li) => li.textContent)).toEqual(["Solo hay casos en Sí. No: sin casos."]);
  });

  it("con dos grupos con casos, la leyenda los muestra y nombra aparte al que no tiene", () => {
    pintar(cruceDe([["1", "A", 400], ["2", "B", 0], ["3", "C", 300]]));
    expect(host.querySelectorAll(".tb-agrupada-fila")).toHaveLength(6);
    const ley = [...host.querySelectorAll(".tb-escala-ley > li")].map((li) => li.textContent ?? "");
    expect(ley).toHaveLength(3);
    expect(ley[2]).toBe("B: sin casos.");
  });

  it("mapa de calor: sin columna para el grupo sin casos, nombrado una vez", () => {
    pintar(cruceDe([["1", "A", 400], ["2", "B", 0], ["3", "C", 300]]), "calor");
    expect([...host.querySelectorAll(".tb-calor-col")].map((c) => c.firstChild?.textContent)).toEqual(["A", "C"]);
    expect(host.querySelector(".tb-escala-ley-sin")?.textContent).toBe("B: sin casos.");
  });
});
