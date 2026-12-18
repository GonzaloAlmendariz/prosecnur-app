// @vitest-environment happy-dom
/** Top Two Box de una escala: la suma de las dos opciones más altas, su regla de partida y el Switch que lo apaga. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { Escala } from "./Escala";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { conTopTwoBox, conTopTwoBoxComparado, topTwoBox, topTwoBoxDelGrupo, topTwoBoxDePartida } from "./topTwoBox";

const ACUERDO: [string, string, number][] = [
  ["1", "Totalmente en desacuerdo", 0.05],
  ["2", "En desacuerdo", 0.1],
  ["3", "Ni de acuerdo ni en desacuerdo", 0.183],
  ["4", "De acuerdo", 0.4],
  ["5", "Totalmente de acuerdo", 0.255],
  ["99", "No sabe", 0.012],
];
const FRECUENCIA = ["Nunca", "Casi nunca", "A veces", "Casi siempre", "Siempre"].map((etiqueta) => ({ etiqueta }));
const acuerdo = () => resultadoDePrueba("frecuencia", 400, ACUERDO.map(([c, e, v]) => [c, e, v, Math.round(v * 400), "publicable"]));

describe("Top Two Box", () => {
  it("al comparar, cada grupo suma sus dos opciones más altas y el Total las suyas, con la decisión del gráfico sin comparar", () => {
    const total = acuerdo().celdas;
    const mujer = total.map((c, i) => ({ ...c, segmento_codigo: "1", valor: [0.1, 0.1, 0.2, 0.3, 0.3, 0][i] ?? 0 }));
    const celdas = [...total, ...mujer];
    expect(topTwoBoxDelGrupo(celdas, "1")).toBeCloseTo(0.6, 6);
    expect(topTwoBoxDelGrupo(celdas, null)).toBeCloseTo(0.655, 6);
    const original = bloqueDePrueba("escala", { variables: ["P1"] });
    expect(conTopTwoBoxComparado(original, total, new Set(), false)).toBe(true);
    expect(conTopTwoBoxComparado(original, total, new Set(), true)).toBe(false);
    expect(conTopTwoBoxComparado(bloqueDePrueba("escala", { variables: ["P1"] }, { top_two_box: false }), total, new Set(), false)).toBe(false);
  });

  it("en una escala codificada al revés (1 = Muy satisfecho) suma las dos primeras", () => {
    const r = resultadoDePrueba("frecuencia", 2599, [
      ["1", "Muy satisfecho", 0.18, 468, "publicable"],
      ["2", "Satisfecho", 0.6, 1559, "publicable"],
      ["3", "Ni satisfecho ni insatisfecho", 0.19, 494, "publicable"],
      ["4", "Insatisfecho", 0.02, 52, "publicable"],
      ["5", "Muy insatisfecho", 0.01, 26, "publicable"],
    ]);
    expect(topTwoBox(r.celdas)).toBeCloseTo(0.78, 6);
  });

  it("suma las dos opciones de código más alto, sin contar No sabe", () => {
    expect(topTwoBox(acuerdo().celdas)).toBeCloseTo(0.655, 6);
  });

  it("sin cifra en una de las dos, la fila no tiene Top Two Box", () => {
    const r = resultadoDePrueba("frecuencia", 40, [["1", "Malo", 0.2, 8, "publicable"], ["2", "Regular", 0.3, 12, "publicable"], ["3", "Bueno", null, null, "suprimida"], ["4", "Muy bueno", 0.4, 16, "publicable"]]);
    expect(topTwoBox(r.celdas)).toBeNull();
  });

  it("va encendido en una escala de acuerdo y apagado en una de frecuencia", () => {
    expect(topTwoBoxDePartida(ACUERDO.map(([, etiqueta]) => ({ etiqueta })))).toBe(true);
    expect(topTwoBoxDePartida(FRECUENCIA)).toBe(false);
    const sinClave = bloqueDePrueba("escala", { variables: ["P1"] });
    expect(conTopTwoBox(sinClave, FRECUENCIA)).toBe(false);
    expect(conTopTwoBox(bloqueDePrueba("escala", { variables: ["P1"] }, { top_two_box: true }), FRECUENCIA)).toBe(true);
  });
});

describe("Top Two Box en la escala", () => {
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
  const listo: CargaDeBloque = { estado: "listo", resultado: acuerdo() };
  const pintar = (aspecto: Record<string, boolean>) =>
    act(() => root.render(<Escala bloque={bloqueDePrueba("escala", { variables: ["P1"] }, aspecto)} carga={listo} contexto={contextoDePrueba()} resaltado={null} />));

  it("una escala de acuerdo lleva la columna con la suma redondeada", () => {
    pintar({});
    expect(host.querySelector(".tb-escala-cab-total.is-ttb")?.textContent).toBe("Top Two Box");
    expect(host.querySelector(".tb-escala-total.is-ttb")?.textContent?.replace(/\s/g, "")).toBe("66%");
  });

  it("el Switch apagado la quita", () => {
    pintar({ top_two_box: false });
    expect(host.querySelector(".is-ttb")).toBeNull();
  });
});
