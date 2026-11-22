import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import {
  CATEGORICA,
  DIVERGENTE,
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
    for (const c of [...SECUENCIA, ...DIVERGENTE, ...CATEGORICA]) {
      const m = css.match(new RegExp(`${c.token}:\\s*(#[0-9a-fA-F]{6})`));
      expect(m?.[1]?.toLowerCase(), c.token).toBe(c.hex);
    }
  });

  it("la paleta de partida es divergente en una escala y categórica si no", () => {
    expect(Object.values(coloresDeLista({}, "acuerdo", opciones, true)).map((c) => c.token)).toEqual(DIVERGENTE.map((c) => c.token));
    expect(Object.values(coloresDeLista({}, "sexo", opciones.slice(0, 3), false)).map((c) => c.token)).toEqual(CATEGORICA.slice(0, 3).map((c) => c.token));
  });

  it("solo se guardan colores del catálogo; un color guardado que no es del catálogo vale el de partida", () => {
    const p = conColorDeOpcion({}, "sexo", "2", "#88CCEE");
    expect(p).toEqual({ sexo: { "2": "#88ccee" } });
    expect(conColorDeOpcion(p, "sexo", "1", "#123456")).toBe(p);
    const ajeno = { sexo: { "1": "#123456" } };
    expect(tieneColoresPropios(ajeno, "sexo")).toBe(false);
    expect(coloresDeLista(ajeno, "sexo", opciones.slice(0, 2), false)["1"]).toEqual(CATEGORICA[0]);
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
