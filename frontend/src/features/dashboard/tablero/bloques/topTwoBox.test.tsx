// @vitest-environment happy-dom
/** Top Two Box de una escala: la suma de las dos opciones más altas, su regla de partida y el Switch que lo apaga. */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { CargaDeBloque } from "../modelo/contratoVista";
import { Escala } from "./Escala";
import { CompararBases } from "./CompararBases";
import { bloqueDePrueba, contextoDePrueba, resultadoDePrueba } from "./pruebaDeBloques";
import { formatoPorcentaje } from "../modelo/formato";
import { conTopTwoBox, conTopTwoBoxComparado, nombreDeLaColumna, porcentajeEntero, topTwoBox, topTwoBoxDelGrupo, topTwoBoxDePartida } from "./topTwoBox";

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
    expect(topTwoBoxDelGrupo(celdas, null)).toBeCloseTo(0.66, 6);
    const original = bloqueDePrueba("escala", { variables: ["P1"] });
    expect(conTopTwoBoxComparado(original, total, new Set(), false)).toBe(true);
    expect(conTopTwoBoxComparado(original, total, new Set(), true)).toBe(false);
    expect(conTopTwoBoxComparado(bloqueDePrueba("escala", { variables: ["P1"] }, { top_two_box: false }), total, new Set(), false)).toBe(false);
  });

  it("suma las dos opciones de código más alto, sin contar No sabe, con los porcentajes que se rotulan (R3)", () => {
    // 40 % + 25.5 %: la barra rotula 40 % y 26 %, y la columna dice 66 %, como el PPT; la suma exacta diría 65.5.
    expect(topTwoBox(acuerdo().celdas)).toBeCloseTo(0.66, 6);
  });

  it("34.5 % y 34.5 % suman 70 %, aunque la suma exacta redondee a 69 %", () => {
    const r = resultadoDePrueba("frecuencia", 1000, [["1", "Totalmente en desacuerdo", 0.155, 155, "publicable"], ["2", "En desacuerdo", 0.155, 155, "publicable"], ["3", "De acuerdo", 0.345, 345, "publicable"], ["4", "Totalmente de acuerdo", 0.345, 345, "publicable"]]);
    expect(topTwoBox(r.celdas)).toBeCloseTo(0.7, 6);
    expect(porcentajeEntero(0.345)).toBe(35);
    expect(formatoPorcentaje(0.345, 0)).toBe(formatoPorcentaje(0.35, 0));
  });

  it("en una escala de tres opciones la columna es el Top Box: la más alta sola (D6)", () => {
    const r = resultadoDePrueba("frecuencia", 100, [["1", "En desacuerdo", 0.2, 20, "publicable"], ["2", "Ni de acuerdo ni en desacuerdo", 0.3, 30, "publicable"], ["3", "De acuerdo", 0.45, 45, "publicable"], ["99", "No sabe", 0.05, 5, "publicable"]]);
    expect(topTwoBox(r.celdas)).toBeCloseTo(0.45, 6);
    expect(nombreDeLaColumna(r.celdas)).toBe("Top Box");
    expect(nombreDeLaColumna(acuerdo().celdas)).toBe("Top Two Box");
  });

  it("sin cifra en una de las dos, la fila no tiene Top Two Box", () => {
    const r = resultadoDePrueba("frecuencia", 40, [["1", "Malo", 0.2, 8, "publicable"], ["2", "Regular", 0.3, 12, "publicable"], ["3", "Bueno", null, null, "suprimida"], ["4", "Muy bueno", 0.4, 16, "publicable"]]);
    expect(topTwoBox(r.celdas)).toBeNull();
  });

  it('una escala que va de lo positivo a lo negativo suma las dos primeras ("Muy satisfecho" = 1)', () => {
    const r = resultadoDePrueba("frecuencia", 100, [["1", "Muy satisfecho", 0.3, 30, "publicable"], ["2", "Satisfecho", 0.4, 40, "publicable"], ["3", "Ni satisfecho ni insatisfecho", 0.2, 20, "publicable"], ["4", "Insatisfecho", 0.07, 7, "publicable"], ["5", "Muy insatisfecho", 0.03, 3, "publicable"]]);
    expect(topTwoBox(r.celdas)).toBeCloseTo(0.7, 6);
  });

  it("Sin información con código 8 no ocupa un punto de la escala", () => {
    const filas: [string, string, number | null, number | null, "publicable"][] = [1, 2, 3, 4, 5, 6, 7].map((k) => [String(k), k === 1 ? "Totalmente en desacuerdo" : k === 7 ? "Totalmente de acuerdo" : `Nivel ${k}`, 0.1, 10, "publicable"]);
    const r = resultadoDePrueba("frecuencia", 100, [...filas, ["8", "SIN INF", 0.3, 30, "publicable"]]);
    expect(topTwoBox(r.celdas)).toBeCloseTo(0.2, 6);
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

  it("una escala que compara bases lleva el Top Two Box de cada base, y el Switch apagado lo quita", () => {
    const comparar = [{ base_datos: "b1", variable: "P1" }, { base_datos: "b2", variable: "P1" }];
    const otra = resultadoDePrueba("frecuencia", 200, ACUERDO.map(([c, e], i) => [c, e, [0.1, 0.1, 0.2, 0.3, 0.3, 0][i] ?? 0, 20, "publicable"]));
    const resultado = { ...acuerdo(), partes: [{ clave: "b1", base_datos: "b1", rotulo_base: "Docentes", resultado: acuerdo() }, { clave: "b2", base_datos: "b2", rotulo_base: "Estudiantes", resultado: otra }] };
    const dibujar = (aspecto: Record<string, boolean>) =>
      act(() => root.render(<CompararBases bloque={bloqueDePrueba("escala", { variables: ["P1"], comparar_bases: comparar }, aspecto)} carga={{ estado: "listo", resultado }} contexto={contextoDePrueba()} resaltado={null} />));
    dibujar({});
    expect(host.querySelector(".tb-cruce.con-ttb")).not.toBeNull();
    expect(host.querySelector(".tb-escala-cab-total.is-ttb")?.textContent).toBe("Top Two Box");
    expect([...host.querySelectorAll(".tb-escala-total.is-ttb")].map((e) => e.textContent?.replace(/\s/g, ""))).toEqual(["66%", "60%"]);
    dibujar({ top_two_box: false });
    expect(host.querySelector(".is-ttb")).toBeNull();
  });
});
