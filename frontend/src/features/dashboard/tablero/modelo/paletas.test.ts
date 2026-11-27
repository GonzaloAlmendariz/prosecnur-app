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
  RESIDUAL_DEL_TABLERO,
  TABLERO,
  TIPOS_DE_PALETA,
  coloresDeLista,
  listasDeLaFuente,
  listasDePreguntas,
  conColorDeOpcion,
  conListaInvertida,
  conMuestrasEnListas,
  conPaletaDeLista,
  esColorLibre,
  listasDelAlcance,
  muestrasDePaleta,
  sinColoresDeListas,
  sinColoresDeLista,
  tieneColoresPropios,
  tipoDePartida,
} from "./paletas";

const HOJA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../../../app/tokens-datos.css");
const opciones = ["1", "2", "3", "4", "5"].map((codigo) => ({ codigo }));

describe("colores por lista", () => {
  it("el catálogo copia los valores de tokens-datos.css", () => {
    const css = readFileSync(HOJA, "utf8");
    for (const c of [...SECUENCIA, ...DIVERGENTE, ...CATEGORICA, ...ESCALA, ...AZULES, ...DICOTOMICA, ...TABLERO, RESIDUAL_DEL_TABLERO, CENTRO, RESIDUAL]) {
      const m = css.match(new RegExp(`${c.token}:\\s*(#[0-9a-fA-F]{6})`));
      expect(m?.[1]?.toLowerCase(), c.token).toBe(c.hex);
    }
  });

  it("la paleta de partida usa los mismos valores que el estándar de Gráficos", () => {
    const ESTANDAR = path.resolve(path.dirname(HOJA), "../../../api/inst/estandar/estandar_pulso.json");
    const paletas = (JSON.parse(readFileSync(ESTANDAR, "utf8")) as { ppt: { paletas: Record<string, { colores: string[] }> } }).ppt.paletas;
    const hex = (cs: readonly { hex: string }[]) => cs.map((c) => c.hex.toUpperCase());
    expect(hex(muestrasDePaleta("escala", 5))).toEqual(paletas.likert_neutro.colores);
    expect(hex(muestrasDePaleta("escala", 4))).toEqual(paletas.likert.colores.slice(0, 4));
    expect(RESIDUAL.hex.toUpperCase()).toBe(paletas.likert.colores[4]);
    expect(hex(muestrasDePaleta("azules", 2))).toEqual(paletas.dicotomica.colores);
    expect(hex(muestrasDePaleta("azules", 5))).toEqual(paletas.categorica.colores);
    const css = readFileSync(HOJA, "utf8").toUpperCase();
    paletas.actores.colores.forEach((color) => expect(css, color).toContain(color));
  });

  // La paleta de partida sigue el criterio de Gráficos (estandar_pulso.json, ppt.paletas): si cambia, cambia aquí.
  it("la paleta de partida de una escala va de naranja a verde, con el centro en gris si los puntos son impares", () => {
    const tokens = (k: number) => Object.values(coloresDeLista({}, "acuerdo", opciones.slice(0, k), true)).map((c) => c.token);
    expect(tokens(5)).toEqual(["--pulso-std-escala-1", "--pulso-std-escala-2", "--pulso-std-neutro", "--pulso-std-escala-3", "--pulso-std-escala-4"]);
    expect(tokens(4)).toEqual(["--pulso-std-escala-1", "--pulso-std-escala-2", "--pulso-std-escala-3", "--pulso-std-escala-4"]);
    expect(tokens(3)).toEqual(["--pulso-std-escala-1", "--pulso-std-neutro", "--pulso-std-escala-4"]);
    expect(muestrasDePaleta("escala", 7).map((c) => c.token)).toEqual([
      "--pulso-nse-4", "--pulso-std-escala-1", "--pulso-std-escala-2", "--pulso-std-neutro", "--pulso-std-escala-3", "--pulso-std-escala-4", "--pulso-mapa-tono-3",
    ]);
  });

  // Manual de estética del tablero (2026-11-26) y decisión de Gonzalo del 27: una lista sin orden sin colores guardados
  // parte de la categórica del tablero, sin celestes. Azules sigue en el catálogo y un color guardado se respeta.
  it("la paleta de partida de una lista sin orden es la categórica del tablero, y pasadas seis opciones el residual", () => {
    const tokens = (k: number) => Object.values(coloresDeLista({}, "sexo", opciones.slice(0, k), false)).map((c) => c.token);
    expect(tokens(2)).toEqual(["--pulso-tablero-cat-1", "--pulso-tablero-cat-2"]);
    expect(tokens(5)).toEqual([1, 2, 3, 4, 5].map((n) => `--pulso-tablero-cat-${n}`));
    const ocho = Array.from({ length: 8 }, (_, i) => ({ codigo: String(i + 1) }));
    expect(Object.values(coloresDeLista({}, "razon", ocho, false)).map((c) => c.token)).toEqual([
      ...[1, 2, 3, 4, 5, 6].map((n) => `--pulso-tablero-cat-${n}`), "--pulso-tablero-cat-residual", "--pulso-tablero-cat-residual",
    ]);
    expect(tipoDePartida(false)).toBe("tablero");
    expect(TIPOS_DE_PALETA, "Azules sigue elegible").toContain("azules");
    expect(TABLERO.map((c) => c.token)).not.toContain("--pulso-std-celeste");
    // Un color guardado se respeta: el celeste guardado sigue siendo celeste.
    expect(coloresDeLista({ sexo: { "2": "#9dc3e6" } }, "sexo", opciones.slice(0, 2), false)["2"].token).toBe("--pulso-std-celeste");
  });

  it("una escala de más de siete puntos o de dos se pinta como una lista sin orden", () => {
    const k = (n: number) => Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1) }));
    expect(Object.values(coloresDeLista({}, "larga", k(9), true))[0]).toEqual(TABLERO[0]);
    expect(Object.values(coloresDeLista({}, "corta", k(2), true)).map((c) => c.token)).toEqual(TABLERO.slice(0, 2).map((c) => c.token));
    expect(Object.values(coloresDeLista({}, "siete", k(7), true))[3]).toEqual(CENTRO);
  });

  it("una opción no sustantiva de una escala va en gris y no ocupa un punto de la rampa", () => {
    const conNs = [...opciones.slice(0, 4), { codigo: "99", no_sustantiva: true }];
    const c = coloresDeLista({}, "acuerdo", conNs, true);
    expect(c["99"]).toEqual(RESIDUAL);
    expect(RESIDUAL.token).toBe("--pulso-std-sin-informacion");
    expect(["1", "2", "3", "4"].map((k) => c[k].token)).toEqual(["--pulso-std-escala-1", "--pulso-std-escala-2", "--pulso-std-escala-3", "--pulso-std-escala-4"]);
  });

  it("un color del catálogo se pinta con su token y uno libre con su hex; un texto que no es color no se guarda", () => {
    const p = conColorDeOpcion({}, "sexo", "2", "#88CCEE");
    expect(p).toEqual({ sexo: { "2": "#88ccee" } });
    expect(coloresDeLista(p, "sexo", opciones.slice(0, 2), false)["2"].token).toBe("--pulso-mapa-tono-6");
    const libre = conColorDeOpcion(p, "sexo", "1", "#BF3E26");
    expect(libre).toEqual({ sexo: { "1": "#bf3e26", "2": "#88ccee" } });
    const c = coloresDeLista(libre, "sexo", opciones.slice(0, 2), false)["1"];
    expect(esColorLibre(c)).toBe(true);
    // Los bloques pintan con `var(${token})`: el respaldo del var es el hex guardado.
    expect(`var(${c.token})`).toBe("var(--tb-color-libre, #bf3e26)");
    expect(c.nombre).toBe("#BF3E26");
    expect(conColorDeOpcion(libre, "sexo", "1", "rojo")).toBe(libre);
    const roto = { sexo: { "1": "rojo" } };
    expect(tieneColoresPropios(roto, "sexo")).toBe(false);
    expect(coloresDeLista(roto, "sexo", opciones.slice(0, 2), false)["1"]).toEqual(TABLERO[0]);
    expect(tieneColoresPropios({ sexo: { "1": "#123456" } }, "sexo")).toBe(true);
  });

  it("el alcance elige la lista, las de su mismo tipo o todas las de su clase", () => {
    const l = (lista: string, n: number, escala: boolean, ns = false) => ({
      lista, escala, opciones: [...Array.from({ length: n }, (_, i) => ({ codigo: String(i + 1), etiqueta: `O${i + 1}` })), ...(ns ? [{ codigo: "99", etiqueta: "No sabe", no_sustantiva: true }] : [])],
    });
    const listas = [l("acuerdo", 5, true), l("satisf", 5, true, true), l("frec", 4, true), l("sexo", 2, false), l("sino", 2, false), l("razon", 13, false)];
    const nombres = (a: "lista" | "tipo" | "tablero", i: number) => listasDelAlcance(listas, listas[i], a).map((x) => x.lista);
    expect(nombres("lista", 0)).toEqual(["acuerdo"]);
    expect(nombres("tipo", 0), "el No sabe no cuenta como punto").toEqual(["acuerdo", "satisf"]);
    expect(nombres("tablero", 0)).toEqual(["acuerdo", "satisf", "frec"]);
    expect(nombres("tipo", 3)).toEqual(["sexo", "sino"]);
    expect(nombres("tablero", 3)).toEqual(["sexo", "sino", "razon"]);
    // Una paleta se reparte en cada lista con su propio número de colores; el No sabe de la escala queda en gris.
    const rampaDe = (k: number) => Array.from({ length: k }, (_, i) => `#0000${(10 + i).toString(16).padStart(2, "0")}`);
    const p = conMuestrasEnListas({}, listasDelAlcance(listas, listas[0], "tablero"), rampaDe);
    expect(Object.keys(p.satisf)).toEqual(["1", "2", "3", "4", "5"]);
    expect(Object.keys(p.frec)).toHaveLength(4);
    expect(coloresDeLista(p, "satisf", listas[1].opciones, true)["99"]).toEqual(RESIDUAL);
    expect(Object.values(conMuestrasEnListas({}, [listas[2]], rampaDe, true).frec)).toEqual(rampaDe(4).reverse());
    expect(conMuestrasEnListas({}, [listas[3]], () => ["#zzzzzz", "#ABCDEF"]).sexo, "un color roto se salta").toEqual({ "2": "#abcdef" });
    expect(sinColoresDeListas(p, [listas[0], listas[1]])).toEqual({ frec: p.frec });
  });

  it("una paleta se aplica en el orden de las opciones, se invierte y se restablece", () => {
    const p = conPaletaDeLista({}, "cantidad", opciones, "secuencial");
    expect(Object.values(p.cantidad)).toEqual(muestrasDePaleta("secuencial", 5).map((c) => c.hex));
    expect(muestrasDePaleta("secuencial", 5)[0].token, "sin el escalón más claro").toBe("--pulso-tablero-seq-1");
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
