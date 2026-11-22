import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  AZULES,
  CATEGORICA,
  CENTRO,
  DICOTOMICA,
  DIVERGENTE,
  ESCALA,
  RESIDUAL,
  SECUENCIA,
  coloresDeLista,
  listasDeLaFuente,
  listasDePreguntas,
  conColorDeOpcion,
  conListaInvertida,
  conPaletaDeLista,
  muestrasDePaleta,
  sinColoresDeLista,
  tieneColoresPropios,
} from "./paletas";

const HOJA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../app/tokens-datos.css");
const opciones = ["1", "2", "3", "4", "5"].map((codigo) => ({ codigo }));

describe("colores por lista", () => {
  it("el catálogo copia los valores de tokens-datos.css", () => {
    const css = readFileSync(HOJA, "utf8");
    for (const c of [...SECUENCIA, ...DIVERGENTE, ...CATEGORICA, ...ESCALA, ...AZULES, ...DICOTOMICA, CENTRO, RESIDUAL]) {
      const m = css.match(new RegExp(`${c.token}:\\s*(#[0-9a-fA-F]{6})`));
      expect(m?.[1]?.toLowerCase(), c.token).toBe(c.hex);
    }
  });

  // La paleta de partida sigue el criterio de Gráficos (estandar_pulso.json, ppt.paletas): si cambia, cambia aquí.
  it("la paleta de partida de una escala va de ocre a verde, con el centro en gris si los puntos son impares", () => {
    const tokens = (k: number) => Object.values(coloresDeLista({}, "acuerdo", opciones.slice(0, k), true)).map((c) => c.token);
    expect(tokens(5)).toEqual(["--pulso-nse-4", "--pulso-mapa-tono-7", "--pulso-nse-0", "--pulso-mapa-tono-0", "--pulso-mapa-tono-3"]);
    expect(tokens(4)).toEqual(["--pulso-nse-4", "--pulso-mapa-tono-7", "--pulso-mapa-tono-0", "--pulso-mapa-tono-3"]);
    expect(tokens(3)).toEqual(["--pulso-nse-4", "--pulso-nse-0", "--pulso-mapa-tono-0"]);
    expect(muestrasDePaleta("escala", 7).map((c) => c.token)).toEqual([
      "--pulso-nse-5", "--pulso-nse-4", "--pulso-mapa-tono-7", "--pulso-nse-0", "--pulso-mapa-tono-4", "--pulso-mapa-tono-0", "--pulso-mapa-tono-3",
    ]);
  });

  it("la paleta de partida de una lista sin orden es azul marino y celeste con dos opciones y la rampa de azules con más", () => {
    const tokens = (k: number) => Object.values(coloresDeLista({}, "sexo", opciones.slice(0, k), false)).map((c) => c.token);
    expect(tokens(2)).toEqual(["--pulso-sig-capsula-texto", "--pulso-mapa-viv-2"]);
    expect(tokens(5)).toEqual(["--pulso-sig-capsula-texto", "--pulso-mapa-viv-4", "--pulso-sig-trama", "--pulso-mapa-zona", "--pulso-mapa-reemplazo-borde"]);
    expect(new Set(muestrasDePaleta("azules", 8).map((c) => c.hex)).size, "ocho opciones, ocho tonos").toBe(8);
  });

  it("una escala de más de siete puntos o de dos se pinta como una lista sin orden", () => {
    const k = (n: number) => Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1) }));
    expect(Object.values(coloresDeLista({}, "larga", k(9), true))[0]).toEqual(AZULES[0]);
    expect(Object.values(coloresDeLista({}, "corta", k(2), true)).map((c) => c.token)).toEqual(DICOTOMICA.map((c) => c.token));
    expect(Object.values(coloresDeLista({}, "siete", k(7), true))[3]).toEqual(CENTRO);
  });

  it("una opción no sustantiva de una escala va en gris cálido y no ocupa un punto de la rampa", () => {
    const conNs = [...opciones.slice(0, 4), { codigo: "99", no_sustantiva: true }];
    const c = coloresDeLista({}, "acuerdo", conNs, true);
    expect(c["99"]).toEqual(RESIDUAL);
    expect(RESIDUAL.token).toBe("--pulso-nse-3");
    expect(["1", "2", "3", "4"].map((k) => c[k].token)).toEqual(["--pulso-nse-4", "--pulso-mapa-tono-7", "--pulso-mapa-tono-0", "--pulso-mapa-tono-3"]);
  });

  it("solo se guardan colores del catálogo; un color guardado que no es del catálogo vale el de partida", () => {
    const p = conColorDeOpcion({}, "sexo", "2", "#88CCEE");
    expect(p).toEqual({ sexo: { "2": "#88ccee" } });
    expect(conColorDeOpcion(p, "sexo", "1", "#123456")).toBe(p);
    const ajeno = { sexo: { "1": "#123456" } };
    expect(tieneColoresPropios(ajeno, "sexo")).toBe(false);
    expect(coloresDeLista(ajeno, "sexo", opciones.slice(0, 2), false)["1"]).toEqual(DICOTOMICA[0]);
  });

  it("una paleta se aplica en el orden de las opciones, se invierte y se restablece", () => {
    const p = conPaletaDeLista({}, "cantidad", opciones, "secuencial");
    expect(Object.values(p.cantidad)).toEqual(muestrasDePaleta("secuencial", 5).map((c) => c.hex));
    expect(muestrasDePaleta("secuencial", 5)[0].token, "sin el escalón más claro").toBe("--pulso-data-seq-1");
    const inv = conListaInvertida(p, "cantidad", opciones, false);
    expect(Object.values(inv.cantidad)).toEqual([...Object.values(p.cantidad)].reverse());
    expect(sinColoresDeLista(inv, "cantidad")).toEqual({});
  });

  it("las listas salen de la fuente, una por list_name, con sus preguntas y si son escala", () => {
    const v = (variable: string, lista: string | null, n: number) => ({
      variable, etiqueta: `Pregunta ${variable}`, tipo: "unica" as const, opciones: Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `O${i + 1}` })),
      sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista, ordinal: null, contexto: null, bateria: 1,
    });
    const fuente = { base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 1, con_peso: 1 }, ponderado: false, avisos: [], variables: [v("A1", "acuerdo", 5), v("A2", "acuerdo", 5), v("S", "sexo", 3), v("U", "unica", 1), v("N", null, 0)] };
    expect(listasDeLaFuente(fuente, { confirmadas: ["acuerdo"], descartadas: [] }).map((l) => [l.lista, l.preguntas.length, l.escala])).toEqual([["acuerdo", 2, true], ["sexo", 1, false]]);
  });

  it("una lista que la app detecta como ordenada se pinta como escala hasta que el analista la descarta", () => {
    const v = (variable: string, lista: string, detectada: boolean) => ({
      variable, etiqueta: variable, tipo: "unica" as const, opciones: [1, 2, 3].map((i) => ({ codigo: String(i), etiqueta: `O${i}` })),
      sirve_como_corte: false, categorias: [], seccion: null, seccion_raiz: null, lista, ordinal: null, contexto: null, bateria: 1, escala_detectada: detectada,
    });
    const fuente = { base: "b", bases: ["b"], bases_estudio: [], por_base: {}, casos: { cuentan: 1, con_peso: 1 }, ponderado: false, avisos: [], variables: [v("A1", "likert", true), v("S", "sexo", false)] };
    expect(listasDeLaFuente(fuente, { confirmadas: [], descartadas: [] }).map((l) => l.escala)).toEqual([true, false]);
    expect(listasDeLaFuente(fuente, { confirmadas: [], descartadas: ["likert"] }).map((l) => l.escala)).toEqual([false, false]);
    expect(listasDePreguntas(fuente, { confirmadas: [], descartadas: [] }).A1).toEqual({ lista: "likert", escala: true, opciones: ["1", "2", "3"] });
  });
});
