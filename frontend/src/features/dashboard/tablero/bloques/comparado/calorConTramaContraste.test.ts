/**
 * Contraste de la cifra sobre una celda con trama en el mapa de calor comparado (pendiente de los recorridos): "57.1 %"
 * en blanco sobre una celda oscura con rayas claras se leía mal. La cifra de una celda con trama lleva el fondo y la
 * tinta del rótulo sobre un área del mapa (superficie al 90 % y texto), que da 4.5 a 1 o más sobre cualquier tono, en
 * el tema claro y en el oscuro. Mismo método que `rotuloSobreAreaContraste.test.ts`.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = leer("comparado.css");
const tsx = leer("CruceComparado.tsx");
const tema = leer("../../lector/publicado/tema.css");
const tokens = `${leer("../../../../../app/tokens-datos.css")}\n${leer("../../../../../app/tokens.css")}`;

const HEX = new Map<string, string>();
for (const m of tokens.matchAll(/(--pulso-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) if (!HEX.has(m[1])) HEX.set(m[1], m[2].toLowerCase());
const CAMBIOS = new Map<string, string>();
for (const m of tema.matchAll(/(--pulso-[a-z0-9-]+):\s*var\((--pulso-[a-z0-9-]+)\)\s*;/g)) CAMBIOS.set(m[1], m[2]);
type Rgb = [number, number, number];
const deHex = (hex: string): Rgb => [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) as Rgb;
function valor(token: string, oscuro: boolean): Rgb {
  const hex = HEX.get((oscuro ? CAMBIOS.get(token) : undefined) ?? token);
  if (!hex) throw new Error(`sin valor para ${token}`);
  return deHex(hex);
}
const mezcla = (a: Rgb, b: Rgb, p: number): Rgb => [0, 1, 2].map((i) => a[i] * p + b[i] * (1 - p)) as Rgb;
function luminancia(c: Rgb): number {
  const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
function contraste(a: Rgb, b: Rgb): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
const TONOS = [0, 1, 2, 3, 4, 5].map((i) => `--pulso-data-seq-${i}`);
/** Neutros del tablero en el tema oscuro: su propio bloque de `tokens-datos.css` (manual de estética del tablero). */
const OSCURO = new Map<string, string>();
for (const m of (/\[data-tb-tema="oscuro"\]\s*\{([^}]*)\}/.exec(tokens)?.[1] ?? "").matchAll(/(--pulso-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) OSCURO.set(m[1], m[2].toLowerCase());
const neutro = (token: string, oscuro: boolean): Rgb => {
  const hex = (oscuro ? OSCURO.get(token) : undefined) ?? HEX.get(token);
  if (!hex) throw new Error(`sin valor para ${token}`);
  return [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) as Rgb;
};
const TEMAS = [
  { nombre: "claro", superficie: neutro("--pulso-tablero-superficie", false), texto: neutro("--pulso-tablero-texto", false) },
  { nombre: "oscuro", superficie: neutro("--pulso-tablero-superficie", true), texto: neutro("--pulso-tablero-texto", true) },
];

describe("mapa de calor comparado: cifra sobre celda con trama", () => {
  it("la cifra va en su propio elemento, con el fondo y la tinta del rótulo sobre un área", () => {
    expect(tsx).toMatch(/className="tb-calor-cifra"/);
    const regla = hoja.match(/\.tb-calor-celda\.is-chica\s*>\s*\.tb-calor-cifra\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(regla).toMatch(/background:\s*color-mix\(in srgb, var\(--tb-superficie\) 90%, transparent\)/);
    expect(regla).toMatch(/color:\s*var\(--tb-texto\)/);
  });

  it.each(TEMAS)("tema $nombre: 4.5 a 1 o más sobre cualquier intensidad de la celda", ({ superficie, texto }) => {
    for (const t of TONOS) {
      for (const pct of [0.12, 0.5, 0.88, 1]) {
        const celda = mezcla(valor(t, false), superficie, pct);
        // La trama: rayas de superficie al 55 % sobre la celda. Debajo de la cifra, el fondo al 90 %.
        for (const debajo of [celda, mezcla(superficie, celda, 0.55)]) {
          expect(contraste(texto, mezcla(superficie, debajo, 0.9)), `${t} al ${pct}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });
});
