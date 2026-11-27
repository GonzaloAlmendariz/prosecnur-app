/**
 * Contraste del rótulo escrito sobre un área del mapa. El área toma el tono de su clase, de `--pulso-tablero-seq-1`
 * a `--pulso-tablero-seq-5` (`mapaClases.ts`, desde el 2026-11-24); el rótulo lleva fondo de superficie al 90 %
 * (`.tb-mapa-rot.is-sobre-area`). Su texto debe leerse con 4.5 a 1 sobre el tono más claro y el más saturado, en
 * el tema claro y en el oscuro (WCAG 1.4.3, texto normal).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = leer("bloques.css");
const tema = leer("../lector/publicado/tema.css");
const tokens = `${leer("../../../../app/tokens-datos.css")}\n${leer("../../../../app/tokens.css")}`;

const HEX = new Map<string, string>();
for (const m of tokens.matchAll(/(--pulso-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) if (!HEX.has(m[1])) HEX.set(m[1], m[2].toLowerCase());
const CAMBIOS = new Map<string, string>();
for (const m of tema.matchAll(/(--pulso-[a-z0-9-]+):\s*var\((--pulso-[a-z0-9-]+)\)\s*;/g)) CAMBIOS.set(m[1], m[2]);

type Rgb = [number, number, number];
const deHex = (hex: string): Rgb => [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) as Rgb;
function valor(token: string, oscuro: boolean): Rgb {
  const otro = oscuro ? CAMBIOS.get(token) : undefined;
  const hex = HEX.get(otro ?? token);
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

const CLASES = [1, 2, 3, 4, 5].map((i) => `--pulso-tablero-seq-${i}`);
// Secuencia del tablero en el tema oscuro (`--tb-seq-N` de `tema.css`); en el claro no se define y queda la rampa del tablero.
const SECUENCIA_OSCURA = new Map<string, string>();
for (const m of tema.matchAll(/(--tb-seq-[0-9]):\s*var\((--pulso-[a-z0-9-]+)\)\s*;/g)) SECUENCIA_OSCURA.set(m[1], m[2]);
const claseOscura = (i: number): Rgb => {
  const token = SECUENCIA_OSCURA.get(`--tb-seq-${i}`);
  if (!token) throw new Error(`el tema oscuro no define --tb-seq-${i}`);
  return valor(token, true);
};
/** Neutros del tablero en el tema oscuro: su propio bloque de `tokens-datos.css` (manual de estética del tablero). */
const OSCURO = new Map<string, string>();
for (const m of (/\[data-tb-tema="oscuro"\]\s*\{([^}]*)\}/.exec(tokens)?.[1] ?? "").matchAll(/(--pulso-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) OSCURO.set(m[1], m[2].toLowerCase());
const neutro = (token: string, oscuro: boolean): Rgb => {
  const hex = (oscuro ? OSCURO.get(token) : undefined) ?? HEX.get(token);
  if (!hex) throw new Error(`sin valor para ${token}`);
  return [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) as Rgb;
};
const TEMAS = [
  { nombre: "claro", superficie: neutro("--pulso-tablero-superficie", false), texto: neutro("--pulso-tablero-texto", false), tonos: CLASES.map((c) => valor(c, false)) },
  // El tema oscuro: la tarjeta es un gris oscuro sin tinte (`--pulso-tablero-superficie`).
  { nombre: "oscuro", superficie: neutro("--pulso-tablero-superficie", true), texto: neutro("--pulso-tablero-texto", true), tonos: [1, 2, 3, 4, 5].map(claseOscura) },
];

describe("mapa: el rótulo sobre un área se lee en todo tono", () => {
  it("la hoja da fondo de superficie al 90 % y tinta de texto al rótulo sobre su área", () => {
    const regla = hoja.match(/\.tb-mapa-rot\.is-sobre-area\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(regla).toMatch(/background:\s*color-mix\(in srgb, var\(--tb-superficie\) 90%, transparent\)/);
    expect(regla).toMatch(/color:\s*var\(--tb-texto\)/);
  });

  it("el área toma el tono de su clase", () => {
    expect(hoja).toMatch(/\.tb-mapa-area\s*\{[^}]*fill:\s*var\(--tb-mapa-tono, var\(--tb-superficie\)\)/);
  });

  it.each(TEMAS)("tema $nombre: 4.5 a 1 o más sobre el tono de cada clase", ({ superficie, texto, tonos }) => {
    tonos.forEach((area, i) => {
      const fondo = mezcla(superficie, area, 0.9);
      expect(contraste(texto, fondo), `clase ${i + 1}`).toBeGreaterThanOrEqual(4.5);
    });
  });

  it("el mapa pide el tono de cada clase a la secuencia del tablero, con la de datos de respaldo", () => {
    const clases = leer("mapaClases.ts");
    for (const i of [1, 2, 3, 4, 5]) expect(clases).toContain(`var(--tb-seq-${i}, var(--pulso-tablero-seq-${i}))`);
  });

  it.each(TEMAS)("tema $nombre: cada clase se distingue del fondo (3 a 1) y más que la anterior: la más alta es la que más resalta", ({ superficie, tonos }) => {
    const contra = tonos.map((t) => contraste(t, superficie));
    // La clase más alta de un mapa (la capital con más de la mitad de la muestra) no puede perderse en el fondo.
    expect(contra[4]).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < contra.length; i += 1) expect(contra[i], `clase ${i + 1}`).toBeGreaterThan(contra[i - 1]);
  });

  it.each(TEMAS)("tema $nombre: sin el fondo, la misma tinta no llega a 4.5 a 1 en alguna clase (lo que el fondo corrige)", ({ texto, tonos }) => {
    const peor = Math.min(...tonos.map((area) => contraste(texto, area)));
    expect(peor).toBeLessThan(4.5);
  });
});
