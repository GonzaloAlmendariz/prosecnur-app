/**
 * Contraste de la cifra sobre una celda del mapa de calor sin trama (defecto 5 del barrido del 2026-11-25): la tinta
 * blanca empezaba al 56 % de intensidad y ahí daba de 2.5 a 4.1 a 1. Ahora la tinta sale de la luminancia de la celda
 * (`tintaDelCalor.ts`) y la hoja escribe la misma cuenta: 4.5 a 1 o más en toda intensidad, tono y tema.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { CONTRASTE_BUSCADO, contrasteDeLaCelda, CORTE_DE_LUMINANCIA, LUMINANCIA_DEL_TEXTO } from "./tintaDelCalor";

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

  it.each(SUPERFICIES)("tema $tema: 4.5 a 1 o más en toda intensidad y todo tono", ({ superficie }) => {
    let menor = Infinity;
    for (const t of TONOS) {
      for (const p of INTENSIDADES) {
        const c = contrasteDeLaCelda(luminancia(mezcla(token(t), superficie, p)));
        menor = Math.min(menor, c);
        expect(c, `${t} al ${Math.round(p * 100)} %`).toBeGreaterThanOrEqual(4.5);
      }
    }
    expect(menor).toBeGreaterThanOrEqual(4.5);
  });

  it("cualquier luminancia de celda, de 0 a 1, queda en 4.5 a 1 o más", () => {
    for (let y = 0; y <= 1.0001; y += 0.001) expect(contrasteDeLaCelda(y), `luminancia ${y.toFixed(3)}`).toBeGreaterThanOrEqual(4.5);
  });

  it.each(SUPERFICIES)("la regla anterior (tinta de la superficie desde el 56 %) no llegaba en el tema $tema", ({ tema, superficie, texto }) => {
    // El tono de partida: la secuencia 4 en el claro y la 2 en el oscuro (`tema.css`).
    const tono = token(tema === "claro" ? "--pulso-data-seq-4" : "--pulso-data-seq-2");
    const anterior = INTENSIDADES.map((p) => contraste(p > 0.55 ? superficie : texto, mezcla(tono, superficie, p)));
    expect(Math.min(...anterior)).toBeLessThan(4.5);
  });

  it("la hoja escribe la misma cuenta, con las mismas constantes", () => {
    const tinta = hoja.match(/--tb-calor-tinta-y:\s*([^;]+);/)?.[1] ?? "";
    expect(tinta).toContain(`(${CORTE_DE_LUMINANCIA} - y) * 100000`);
    expect(tinta).toContain(`(y + 0.05) / ${CONTRASTE_BUSCADO} - 0.05, ${LUMINANCIA_DEL_TEXTO})`);
    // La tinta se calcula sobre el color de la propia celda, y solo donde el navegador sabe hacerlo.
    expect(hoja).toMatch(/@supports \(color: color\(from white xyz-d65 x y z\)\)/);
    expect(hoja).toMatch(/color:\s*color\(from var\(--tb-calor-fondo\) xyz-d65 calc\(0\.9505 \* var\(--tb-calor-tinta-y\)\) var\(--tb-calor-tinta-y\) calc\(1\.089 \* var\(--tb-calor-tinta-y\)\)\)/);
    expect(hoja).toMatch(/\.tb-calor-celda\s*\{[^}]*--tb-calor-fondo:\s*color-mix\(in srgb, var\(--tb-calor-tono, var\(--pulso-data-seq-4\)\) var\(--tb-calor, 0%\), var\(--tb-superficie\)\);[^}]*background:\s*var\(--tb-calor-fondo\)/);
  });
});

describe("la cifra de un tramo apilado usa la misma cuenta", () => {
  it("la hoja deriva la tinta de la luminancia del tono del tramo, con las mismas constantes", () => {
    const m = /\.tb-escala-pista\.is-apilada\.tb-tramos > \.tb-tramo-cifra \{([^}]*)\}/.exec(hoja);
    expect(m).not.toBeNull();
    const regla = m![1];
    expect(regla).toContain(`(${CORTE_DE_LUMINANCIA} - y)`);
    expect(regla).toContain(`(y + 0.05) / ${CONTRASTE_BUSCADO} - 0.05, ${LUMINANCIA_DEL_TEXTO})`);
    expect(regla).toMatch(/color:\s*color\(from var\(--tb-tono\) xyz-d65/);
    // Gana a la regla del tema oscuro (`lector/publicado/tema.css`), que tiene tres clases como mucho.
    expect((m![0].split("{")[0].match(/\./g) ?? []).length).toBeGreaterThanOrEqual(4);
  });
  it("con esa cuenta, la cifra llega a 4.5 a 1 sobre cada tono de la secuencia y de las categorías", () => {
    for (const t of TONOS) expect(contrasteDeLaCelda(luminancia(token(t))), t).toBeGreaterThanOrEqual(4.5);
  });
  it.each(SUPERFICIES)("la cifra final de las líneas mezcla su tono con la tinta del texto y llega a 4.5 a 1 en el tema $tema", ({ superficie, texto }) => {
    expect(hoja).toMatch(/\.tb-lineas-punto > b \{[^}]*color:\s*color-mix\(in srgb, var\(--tb-tono\) 40%, var\(--tb-texto\)\)/);
    for (const t of TONOS) expect(contraste(mezcla(token(t), texto, 0.4), superficie), t).toBeGreaterThanOrEqual(4.5);
  });
});
