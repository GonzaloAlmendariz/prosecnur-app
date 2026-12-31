/**
 * S20: un bloque nuevo entra con al menos el mínimo en que su tipo se lee (`tamanoMinimoDelBloque`, la tabla de
 * capacidad), no solo con el tope del tirador; y la tabla deja sus columnas de cifras al ancho de su contenido.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { tamanoMinimoDelBloque } from "../../modelo/capacidadDeTipos";
import { normalizarTablero } from "../../modelo/normalizar";
import { TIPOS_BLOQUE } from "../../modelo/tipos";
import { bloqueDeTipo, tamanoDeAlta } from "./accionesBiblioteca";

const doc = normalizarTablero({ schema: "tablero/v1", revision: 3, paginas: [] });

describe("tamaño con que entra un bloque nuevo (S20)", () => {
  it("un bloque de partida más chico que el mínimo de su tipo crece hasta él", () => {
    // Un mapa de resultado de 4 por 6 está bajo su mínimo de 5 por 10 (barrido del 2026-11-25).
    expect(tamanoDeAlta({ tipo: "mapa_resultado", aspecto: {}, posicion: { col: 0, fila: 0, ancho: 4, alto: 6 } })).toEqual({ ancho: 5, alto: 10 });
    expect(tamanoDeAlta({ tipo: "dona", aspecto: {}, posicion: { col: 0, fila: 0, ancho: 3, alto: 4 } })).toEqual({ ancho: 3, alto: 6 });
  });

  it("un tamaño mayor que el mínimo se conserva", () => {
    expect(tamanoDeAlta({ tipo: "tabla", aspecto: {}, posicion: { col: 0, fila: 0, ancho: 8, alto: 7 } })).toEqual({ ancho: 8, alto: 7 });
  });

  // Mata: la cifra que nace en 3 filas con un título de dos líneas y pierde su base.
  it("una cifra con el título en dos líneas nace con una fila más", () => {
    const cifra = (titulo: string) => tamanoDeAlta({ tipo: "cifra", aspecto: { titulo }, posicion: { col: 0, fila: 0, ancho: 3, alto: 3 } });
    expect(cifra("Edad")).toEqual({ ancho: 3, alto: 3 });
    expect(cifra("Minutos que esperó en la última llamada")).toEqual({ ancho: 3, alto: 4 });
  });

  it("ningún tipo nace desde la biblioteca bajo su mínimo", () => {
    for (const tipo of TIPOS_BLOQUE) {
      const b = bloqueDeTipo(doc, tipo);
      const t = tamanoDeAlta(b);
      const m = tamanoMinimoDelBloque(b);
      expect(t.ancho, tipo).toBeGreaterThanOrEqual(m.ancho);
      expect(t.alto, tipo).toBeGreaterThanOrEqual(m.alto);
    }
  });
});

describe("cifra en un bloque bajo", () => {
  it("el título cede a una línea antes que la base", () => {
    const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../bloques/bloques.css"), "utf8");
    expect(hoja).toMatch(/:has\(\.tb-cifra\[data-baja="si"\]\) \.tb-bloque-titulo \{ -webkit-line-clamp: 1; line-clamp: 1; \}/);
  });
});

describe("tabla en un bloque angosto (S20)", () => {
  const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../../bloques/bloques.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

  it("las columnas de cifras van al ancho de su contenido y no se parten", () => {
    expect(hoja).toMatch(/\.tb-tabla :is\(th, td\)\.is-num \{ width: 1%; \}/);
    expect(hoja).toMatch(/\.tb-tabla \.is-num \{[^}]*white-space: nowrap;/);
  });

  it("en un bloque angosto el rótulo de fila cede su mínimo y se parte", () => {
    const angosto = /@container tbcuerpo \(max-width: 340px\) \{(\s*\.tb-tabla [\s\S]*?)\n\}/.exec(hoja)?.[1] ?? "";
    expect(angosto).toMatch(/\.tb-tabla tbody th \{[^}]*overflow-wrap: anywhere;/);
  });
});
