/**
 * Tinta de la cifra sobre su celda, por APCA (decisión de Gonzalo del 2026-11-27, reemplaza el corte WCAG 2 de 4.5 a 1):
 * gana la tinta de mayor |Lc| en toda intensidad, tono y tema, y la hoja escribe la misma cuenta.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CANAL_TINTA_OSCURA, CORTE_APCA, lcApca, lcDeLaTinta, luminanciaApca, LUMINANCIA_TINTA_OSCURA, PISO_LC, tintaSobre } from "./tintaDelCalor";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = leer("bloques.css");
const tokens = `${leer("../../../../app/tokens-datos.css")}\n${leer("../../../../app/tokens.css")}`;

type Rgb = [number, number, number];
const HEX = new Map<string, string>();
for (const m of tokens.matchAll(/(--pulso-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) if (!HEX.has(m[1])) HEX.set(m[1], m[2].toLowerCase());
const deHex = (hex: string): Rgb => [0, 1, 2].map((i) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16)) as Rgb;
const token = (t: string): Rgb => {
  const hex = HEX.get(t);
  if (!hex) throw new Error(`sin valor para ${t}`);
  return deHex(hex);
};
const mezcla = (a: Rgb, b: Rgb, p: number): Rgb => [0, 1, 2].map((i) => a[i] * p + b[i] * (1 - p)) as Rgb;
function luminancia(c: Rgb): number {
  const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}
const contraste = (a: Rgb, b: Rgb): number => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};

/** Todos los tonos de datos de la casa (la secuencia y los categóricos): una lista puede pintar la celda con cualquiera. */
const TONOS = [...HEX.keys()].filter((t) => /^--pulso-data-/.test(t));
/** Superficies sobre las que se mezcla la celda: el tema claro, el oscuro (`tema.css`) y el fondo de la sala. */
const SUPERFICIES: { tema: string; superficie: Rgb; texto: Rgb }[] = [
  { tema: "claro", superficie: token("--pulso-surface"), texto: token("--pulso-text") },
  { tema: "oscuro", superficie: mezcla(token("--pulso-data-seq-5"), [0, 0, 0], 0.75), texto: token("--pulso-data-seq-0") },
  { tema: "sala", superficie: mezcla(token("--pulso-data-seq-5"), [0, 0, 0], 0.55), texto: token("--pulso-data-seq-0") },
];
const INTENSIDADES = Array.from({ length: 101 }, (_, i) => i / 100);

describe("mapa de calor: tinta de la cifra sobre su celda", () => {
  it("hay tonos y superficies que medir", () => {
    expect(TONOS.length).toBeGreaterThanOrEqual(6);
  });

  it.each(SUPERFICIES)("tema $tema: gana la tinta de mayor |Lc| en toda intensidad y todo tono", ({ superficie }) => {
    for (const t of TONOS) {
      for (const p of INTENSIDADES) {
        const y = luminanciaApca(mezcla(token(t), superficie, p));
        const clara = lcApca(1, y);
        const oscura = lcApca(LUMINANCIA_TINTA_OSCURA, y);
        expect(tintaSobre(mezcla(token(t), superficie, p)), `${t} al ${Math.round(p * 100)} %`).toBe(clara > oscura ? "clara" : "oscura");
      }
    }
  });

  it("el corte es el empate de las dos tintas", () => {
    expect(Math.abs(lcApca(1, CORTE_APCA) - lcApca(LUMINANCIA_TINTA_OSCURA, CORTE_APCA))).toBeLessThan(0.1);
    expect(CANAL_TINTA_OSCURA ** 2.4).toBeCloseTo(LUMINANCIA_TINTA_OSCURA, 3);
  });

  it("fuera de la franja de empate la tinta elegida llega al piso de Lc 60", () => {
    for (let y = 0; y <= 1.0001; y += 0.001) {
      const lc = lcDeLaTinta(y);
      if (y < 0.24 || y > 0.55) expect(lc, `luminancia ${y.toFixed(3)}`).toBeGreaterThanOrEqual(PISO_LC);
      expect(lc, `luminancia ${y.toFixed(3)}`).toBeGreaterThan(51);
    }
  });

  it("la hoja escribe la misma cuenta, con las mismas constantes", () => {
    const tinta = hoja.match(/--tb-calor-tinta-c:\s*([^;]+);/)?.[1] ?? "";
    expect(tinta).toContain(`${CANAL_TINTA_OSCURA} + ${(1 - CANAL_TINTA_OSCURA).toFixed(3)} * clamp(0, (${CORTE_APCA} - (0.2126729 * pow(r, 2.4) + 0.7151522 * pow(g, 2.4) + 0.072175 * pow(b, 2.4))) * 100000, 1)`);
    expect(hoja).toMatch(/@supports \(color: color\(from white srgb pow\(r, 2\.4\) g b\)\)/);
    expect(hoja).toMatch(/color:\s*color\(from var\(--tb-calor-fondo\) srgb var\(--tb-calor-tinta-c\) var\(--tb-calor-tinta-c\) var\(--tb-calor-tinta-c\)\)/);
    expect(hoja).toMatch(/\.tb-calor-celda\s*\{[^}]*--tb-calor-fondo:\s*color-mix\(in srgb, var\(--tb-calor-tono, var\(--pulso-data-seq-4\)\) var\(--tb-calor, 0%\), var\(--tb-superficie\)\);[^}]*background:\s*var\(--tb-calor-fondo\)/);
  });
});

describe("la cifra de un tramo apilado usa la misma cuenta", () => {
  it("la hoja deriva la tinta del tono del tramo, con las mismas constantes", () => {
    const m = /\.tb-escala-pista\.is-apilada\.tb-tramos > \.tb-tramo-cifra \{([^}]*)\}/.exec(hoja);
    expect(m).not.toBeNull();
    const regla = m![1];
    expect(regla).toContain(`(${CORTE_APCA} - (0.2126729 * pow(r, 2.4)`);
    expect(regla).toMatch(/color:\s*color\(from var\(--tb-tono\) srgb var\(--tb-tramo-tinta-c\)/);
    // Gana a la regla del tema oscuro (`lector/publicado/tema.css`), que tiene tres clases como mucho.
    expect((m![0].split("{")[0].match(/\./g) ?? []).length).toBeGreaterThanOrEqual(4);
  });
  it.each(SUPERFICIES)("la cifra final de las líneas mezcla su tono con la tinta del texto y llega a 4.5 a 1 en el tema $tema", ({ superficie, texto }) => {
    expect(hoja).toMatch(/\.tb-lineas-punto > b \{[^}]*color:\s*color-mix\(in srgb, var\(--tb-tono\) 40%, var\(--tb-texto\)\)/);
    for (const t of TONOS) expect(contraste(mezcla(token(t), texto, 0.4), superficie), t).toBeGreaterThanOrEqual(4.5);
  });
});
