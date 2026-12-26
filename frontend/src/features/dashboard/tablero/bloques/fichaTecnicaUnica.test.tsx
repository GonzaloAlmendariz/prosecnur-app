// @vitest-environment happy-dom
/**
 * Ficha técnica única del estudio (contrato E3, 17.2; decisiones del dueño del 2026-11-22):
 * - dos márgenes con nombre propio, nunca un "margen" a secas, con el porcentaje de la casa;
 * - encuestas programadas y nivel de confianza cuando llegan;
 * - lo deducido se muestra y solo el editor lo marca "deducido" con su origen;
 * - con varias bases, una columna por base para lo que es de cada base y una sola vez lo del estudio.
 */
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import type { ContextoDeBloque, ModoDeVista } from "../modelo/contratoVista";
import { normalizarResultado } from "../modelo/normalizar";
import type { FichaDelEstudio, Resultado } from "../modelo/tipos";
import { FichaTecnica } from "./FichaTecnica";
import { fichaPorBase, filasDeLaFicha, filasDetalladas, porcentajeDeFicha, textoDeLinea } from "./filasDeLaFicha";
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

/** Salida real de acnur_acg (POST /resolver con ficha: true, contrato 17.3). */
const ACNUR = {
  casos: 1283, base: "b1", base_datos: "b1", rotulo_base: "Monitoreo Territorial", ponderado: false,
  ponderacion: { estado: "sin_config", modo: null, columna: null, n_efectivo: null, deff: null },
  tipo: "territorial", campo: { inicio: "2026-06-13", fin: "2026-07-03" }, universo: null, n_programado: 1200,
  margen_diseno: [
    { componente: "Muestra con representatividad a nivel universidad", valor: 0.025 },
    { componente: "Muestra con representatividad a nivel facultad", valor: 0.05 },
  ],
  margen_logrado: 0.0274, confianza: 0.95, minimo_casos: { suprimir: 5, insuficiente: 30 }, faltan: ["universo"], deducidos: ["tipo", "campo"],
};

/** acrconta con dos bases (paquete): sin Cálculo ni Hojas de ruta, tipo deducido. */
const base = (codigo: string, rotulo: string, casos: number) => ({
  casos, base: codigo, base_datos: codigo, rotulo_base: rotulo, ponderado: false,
  ponderacion: { estado: "sin_config", modo: null, columna: null, n_efectivo: null, deff: null },
  tipo: "acreditacion", campo: null, universo: null, n_programado: null, margen_diseno: null, margen_logrado: null, confianza: null,
  minimo_casos: { suprimir: 5, insuficiente: 30 }, faltan: ["campo", "universo"], deducidos: ["tipo"],
});
const MAZO = { ...base("b1", "Estudiantes", 172), bases: [base("b1", "Estudiantes", 172), base("b2", "Docentes", 52)] };

const resultado = (ficha: unknown): Resultado => {
  const r = normalizarResultado({ medida: "ficha", variables: [], cruce: null, corte: [], ponderado: false, escala: "ficha", orden_filas: "consulta", proporciones_suman_uno: null, base: 1, avisos: [], celdas: [], ficha });
  if (!r) throw new Error("vacío");
  return r;
};
const fichaDe = (x: unknown): FichaDelEstudio => {
  const f = resultado(x).ficha;
  if (!f) throw new Error("sin ficha");
  return f;
};

const b = { ...bloqueDePrueba("ficha_tecnica", {}, { titulo: "Ficha técnica" }), consulta: null };
const ctx = (modo: ModoDeVista): ContextoDeBloque => ({ ...contextoDePrueba(), modo });
const pintar = (ficha: unknown, modo: ModoDeVista) =>
  act(() => root.render(<FichaTecnica bloque={b} carga={{ estado: "listo", resultado: resultado(ficha) }} contexto={ctx(modo)} resaltado={null} />));
const filas = () =>
  [...host.querySelectorAll(".tb-ficha-tecnica > div")].map((d) => [d.querySelector("dt")?.textContent, d.querySelector("dd")?.textContent]);

describe("ficha técnica única del estudio", () => {
  it("porcentaje de la casa, sin el .0 de relleno", () => {
    expect(porcentajeDeFicha(0.025)).toMatch(/^2\.5\s%$/);
    expect(porcentajeDeFicha(0.05)).toMatch(/^5\s%$/);
    expect(porcentajeDeFicha(0.0274)).toMatch(/^2\.7\s%$/);
    expect(porcentajeDeFicha(0.95)).toMatch(/^95\s%$/);
  });

  it("en la vista publicada: dos márgenes con nombre propio, programadas y confianza; sin marcas de autor", () => {
    pintar(ACNUR, "lector");
    const sp = (t: string | null | undefined) => (t ?? "").replace(/\s/g, " ");
    expect(filas().map(([k, v]) => [k, sp(v)])).toEqual([
      ["Casos", "1,283 casos"],
      ["Tipo de estudio", "Territorial"],
      ["Trabajo de campo", "Del 13 de junio de 2026 al 3 de julio de 2026"],
      ["Encuestas programadas", "1,200"],
      ["Nivel de confianza", "95 %"],
      ["Margen de diseño", "±2.5 puntos porcentuales (Muestra con representatividad a nivel universidad)±5.0 puntos porcentuales (Muestra con representatividad a nivel facultad)"],
      ["Margen con la muestra lograda", "±2.7 puntos porcentuales"],
      ["Ponderación", "Sin ponderar"],
    ]);
    // Cada componente del margen de diseño en su línea.
    expect(host.querySelectorAll(".tb-ficha-linea").length).toBe(2);
    expect(host.textContent).not.toMatch(/deducido|Falta declarar|deff|n_eff|margen_/);
    expect(host.querySelector(".tb-ficha-deducido")).toBeNull();
  });

  it("en la lámina tampoco aparece la marca", () => {
    pintar(ACNUR, "lamina");
    expect(host.querySelector(".tb-ficha-deducido")).toBeNull();
    expect(host.textContent).not.toContain("deducido");
  });

  it("en el editor, lo deducido lleva su marca con el origen y el pie nombra lo que falta", () => {
    pintar(ACNUR, "editor");
    const marcas = [...host.querySelectorAll<HTMLElement>(".tb-ficha-deducido")];
    const dueñas = marcas.map((m) => m.closest("div")?.querySelector("dt")?.textContent);
    expect(dueñas).toEqual(["Tipo de estudio", "Trabajo de campo"]);
    expect(marcas[0].getAttribute("title")).toContain("Monitoreo");
    expect(marcas[1].getAttribute("title")).toContain("fecha de la base");
    expect(marcas[0].getAttribute("title")).toContain("Ficha del estudio");
    // El nombre accesible lleva el origen, no solo la palabra.
    expect(marcas[0].textContent).toContain("Deducido de los módulos del proyecto");
    expect(host.textContent).toContain("Falta declarar en la Ficha del estudio el universo.");
  });

  it("un margen de diseño de un solo componente es solo el valor; sin margen no hay fila", () => {
    const uno = filasDeLaFicha(fichaDe({ ...ACNUR, margen_diseno: [{ componente: "Muestra", valor: 0.05 }] }));
    expect(uno.find(([k]) => k === "Margen de diseño")?.[1]).toBe("±5.0 puntos porcentuales");
    const media = filasDeLaFicha(fichaDe({ ...ACNUR, margen_diseno: [{ componente: "Muestra", valor: 0.05, media: true }] }));
    expect(media.find(([k]) => k === "Margen de diseño")?.[1]).toMatch(/^±5\.0\s% de la media$/);
    const sin = filasDeLaFicha(fichaDe({ ...ACNUR, margen_diseno: null, margen_logrado: null, confianza: null, n_programado: null }));
    expect(sin.map(([k]) => k)).not.toEqual(expect.arrayContaining(["Margen de diseño"]));
    expect(sin.some(([k]) => /Margen|confianza|programadas/.test(k))).toBe(false);
  });

  it("ponderada: efecto de diseño de los pesos y muestra efectiva con su nombre del oficio", () => {
    const f = fichaDe({ ...ACNUR, ponderado: true, ponderacion: { estado: "aplicada", modo: "raking", columna: "peso", n_efectivo: 980.4, deff: 1.31 } });
    const r = filasDetalladas(f).map((x) => [x.rotulo, x.lineas.map(textoDeLinea).join(" ")]);
    expect(r).toEqual(expect.arrayContaining([["Ponderación", "Ponderada"], ["Efecto de diseño de los pesos", "1.31"], ["Muestra efectiva", "980"]]));
  });

  it("un resultado de un motor anterior, sin las claves nuevas, se dibuja igual que antes", () => {
    const { n_programado: _n, margen_diseno: _m, margen_logrado: _l, confianza: _c, deducidos: _d, ...viejo } = ACNUR;
    pintar(viejo, "editor");
    expect(filas().map(([k]) => k)).toEqual(["Casos", "Tipo de estudio", "Trabajo de campo", "Ponderación"]);
    expect(host.querySelector(".tb-ficha-deducido")).toBeNull();
  });

  it("con varias bases: una columna por base para lo de cada base y una sola vez lo del estudio", () => {
    const t = fichaPorBase(fichaDe(MAZO));
    expect(t?.bases.map((x) => x.rotulo)).toEqual(["Estudiantes", "Docentes"]);
    expect(t?.filas.map((f) => [f.rotulo, f.alcance])).toEqual([
      ["Casos", "base"],
      ["Tipo de estudio", "estudio"],
      ["Ponderación", "base"],
    ]);
    expect(fichaPorBase(fichaDe(ACNUR))).toBeNull();

    pintar(MAZO, "lector");
    const tabla = host.querySelector("table.tb-ficha-tecnica");
    expect([...(tabla?.querySelectorAll("thead th") ?? [])].map((th) => [th.textContent, th.getAttribute("scope")])).toEqual([
      ["Estudiantes", "col"],
      ["Docentes", "col"],
    ]);
    const cuerpo = [...(tabla?.querySelectorAll("tbody tr") ?? [])].map((tr) => [...tr.children].map((c) => c.textContent));
    expect(cuerpo).toEqual([
      ["Casos", "172 casos", "52 casos"],
      ["Tipo de estudio", "Multiactor"],
      ["Ponderación", "Sin ponderar", "Sin ponderar"],
    ]);
    expect(tabla?.querySelector("tbody tr:nth-child(2) td")?.getAttribute("colspan")).toBe("2");
    expect(host.textContent).not.toContain("deducido");
    // En el editor, la marca va en la fila del estudio.
    pintar(MAZO, "editor");
    expect([...host.querySelectorAll(".tb-ficha-deducido")].map((m) => m.closest("tr")?.querySelector("th")?.textContent)).toEqual(["Tipo de estudio"]);
  });
});
