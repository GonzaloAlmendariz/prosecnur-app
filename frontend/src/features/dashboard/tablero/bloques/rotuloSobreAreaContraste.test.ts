/**
 * Contraste del rótulo escrito sobre un área del mapa. El área toma el tono de su cifra en la rampa de
 * `--pulso-data-seq-4` sobre la superficie (del 18 % al 100 %); el rótulo lleva fondo de superficie al 90 %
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

const TEMAS = [
  { nombre: "claro", superficie: valor("--pulso-surface", false), texto: valor("--pulso-text", false), rampa: valor("--pulso-data-seq-4", false) },
  // El tema oscuro: la superficie es el azul más oscuro con un 25 % de negro (`tema.css`).
  { nombre: "oscuro", superficie: mezcla(valor("--pulso-data-seq-5", false), [0, 0, 0], 0.75), texto: valor("--pulso-text", true), rampa: valor("--pulso-data-seq-4", true) },
];
const TONOS = Array.from({ length: 42 }, (_, i) => 18 + i * 2);

describe("mapa: el rótulo sobre un área se lee en todo tono", () => {
  it("la hoja da fondo de superficie al 90 % y tinta de texto al rótulo sobre su área", () => {
    const regla = hoja.match(/\.tb-mapa-rot\.is-sobre-area\s*\{([^}]*)\}/)?.[1] ?? "";
    expect(regla).toMatch(/background:\s*color-mix\(in srgb, var\(--tb-superficie\) 90%, transparent\)/);
    expect(regla).toMatch(/color:\s*var\(--tb-texto\)/);
  });

  it("la rampa del área va del 18 % al 100 % del tono sobre la superficie", () => {
    expect(hoja).toMatch(/\.tb-mapa-area\s*\{[^}]*fill:\s*color-mix\(in srgb, var\(--pulso-data-seq-4\) var\(--tb-calor, 0%\), var\(--tb-superficie\)\)/);
  });

  it.each(TEMAS)("tema $nombre: 4.5 a 1 o más del tono más claro al más saturado", ({ superficie, texto, rampa }) => {
    for (const t of TONOS) {
      const area = mezcla(rampa, superficie, t / 100);
      const fondo = mezcla(superficie, area, 0.9);
      expect(contraste(texto, fondo), `tono ${t} %`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(TEMAS)("tema $nombre: sin el fondo, la misma tinta no llega a 4.5 a 1 en algún tono (lo que el fondo corrige)", ({ superficie, texto, rampa }) => {
    const peor = Math.min(...TONOS.map((t) => contraste(texto, mezcla(rampa, superficie, t / 100))));
    expect(peor).toBeLessThan(4.5);
  });
});
