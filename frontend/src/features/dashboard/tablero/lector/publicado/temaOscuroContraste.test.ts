/**
 * Contraste de los tonos de partida en el tema oscuro. Cada color con que un bloque parte (la rampa de azules, la
 * pareja de dos opciones, la escala, los grises, los tonos de las bases, la barra de un solo tono y los tres tramos
 * del color por valor) se resuelve como lo hace la hoja del tema (`tema.css`) y se compara con la superficie de los
 * bloques en ese tema: al menos 3 a 1, el mínimo de un elemento gráfico (WCAG 1.4.11).
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { TONOS_CATEGORICOS, TONOS_DE_BASES, TONOS_SECUENCIA } from "../../bloques/partes";
import { AZULES, CENTRO, DICOTOMICA, ESCALA, RESIDUAL } from "../../modelo/paletas";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tema = leer("tema.css");
const tokens = `${leer("../../../../../app/tokens-datos.css")}\n${leer("../../../../../app/tokens.css")}`;

const HEX = new Map<string, string>();
for (const m of tokens.matchAll(/(--pulso-[a-z0-9-]+):\s*(#[0-9a-fA-F]{6})\b/g)) if (!HEX.has(m[1])) HEX.set(m[1], m[2].toLowerCase());

/** Tonos que el tema oscuro cambia por otro de la casa: `--a: var(--b);`. */
const CAMBIOS = new Map<string, string>();
for (const m of tema.matchAll(/(--(?:pulso|tb)-[a-z0-9-]+):\s*var\((--pulso-[a-z0-9-]+)\)\s*;/g)) CAMBIOS.set(m[1], m[2]);

function enOscuro(token: string, pasos = 0): string {
  const otro = CAMBIOS.get(token);
  if (otro && pasos < 4) return enOscuro(otro, pasos + 1);
  const hex = HEX.get(token);
  if (!hex) throw new Error(`sin valor para ${token}`);
  return hex;
}

const canal = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
function luminancia(hex: string): number {
  const f = (c: number) => (c / 255 <= 0.04045 ? c / 255 / 12.92 : ((c / 255 + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(canal(hex, 0)) + 0.7152 * f(canal(hex, 1)) + 0.0722 * f(canal(hex, 2));
}
function contraste(a: string, b: string): number {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
/** `color-mix(in srgb, a, negro p%)`. */
function conNegro(hex: string, p: number): string {
  return `#${[0, 1, 2].map((i) => Math.round(canal(hex, i) * (1 - p)).toString(16).padStart(2, "0")).join("")}`;
}

describe("tema oscuro: contraste de los tonos de partida", () => {
  // La superficie de los bloques en el tema oscuro: el azul de datos más oscuro con un 25 % de negro.
  it("la superficie sale del azul más oscuro de los datos", () => {
    expect(tema).toMatch(/--pulso-surface:\s*color-mix\(in srgb, var\(--pulso-data-seq-5\), black 25%\)/);
  });
  const superficie = conNegro(HEX.get("--pulso-data-seq-5") ?? "", 0.25);

  const deVar = (v: string) => v.replace(/^var\((--[a-z0-9-]+)(?:,.*)?\)$/, "$1");
  const partida: [string, string][] = [
    ...AZULES.map((c) => [`rampa de azules, ${c.nombre}`, c.token] as [string, string]),
    ...DICOTOMICA.map((c) => [`dos opciones, ${c.nombre}`, c.token] as [string, string]),
    ...ESCALA.map((c) => [`escala, ${c.nombre}`, c.token] as [string, string]),
    ["centro de la escala", CENTRO.token],
    ["opción no sustantiva", RESIDUAL.token],
    ...TONOS_CATEGORICOS.map((v, i) => [`categórico ${i + 1}`, deVar(v)] as [string, string]),
    ...TONOS_DE_BASES.map((v, i) => [`base ${i + 1}`, deVar(v)] as [string, string]),
    ...TONOS_SECUENCIA.slice(1).map((v, i) => [`secuencia, escalón ${i + 1}`, deVar(v)] as [string, string]),
    ["barra de un solo tono", "--tb-barra-de-partida"],
    ["mapas y mapa de calor", "--pulso-data-seq-4"],
    ["color por valor, tramo bajo", "--pulso-danger-solid"],
    ["color por valor, tramo medio", "--pulso-warn-accent"],
    ["color por valor, tramo alto", "--pulso-success-fg"],
  ];

  it.each(partida)("%s llega a 3 a 1 sobre la superficie oscura", (_nombre, token) => {
    expect(contraste(enOscuro(token), superficie)).toBeGreaterThanOrEqual(3);
  });

  it("el azul marino, sin su equivalente oscuro, no se vería: por eso el tema lo cambia", () => {
    const marino = HEX.get("--pulso-sig-capsula-texto") ?? "";
    expect(contraste(marino, superficie)).toBeLessThan(1.5);
    expect(CAMBIOS.get("--pulso-sig-capsula-texto")).toBe("--pulso-data-seq-3");
  });

  it("los cinco escalones de la secuencia son tonos distintos, del menos al más luminoso", () => {
    const l = TONOS_SECUENCIA.slice(1).map((v) => luminancia(enOscuro(deVar(v))));
    for (let i = 1; i < l.length; i += 1) expect(l[i]).toBeGreaterThan(l[i - 1] + 0.04);
  });

  it("la cifra sobre un tramo va en tinta oscura, que se lee sobre todos los tonos del tema", () => {
    expect(tema).toMatch(/\[data-tb-tema="oscuro"\] \.tb-tramo-cifra,[\s\S]*?color:\s*var\(--pulso-data-seq-5\)/);
    const tinta = HEX.get("--pulso-data-seq-5") ?? "";
    for (const [, token] of partida) expect(contraste(enOscuro(token), tinta)).toBeGreaterThanOrEqual(2.5);
  });

  it("las dos opciones de una pregunta siguen distinguiéndose entre sí", () => {
    const [a, b] = DICOTOMICA.map((c) => enOscuro(c.token));
    expect(contraste(a, b)).toBeGreaterThanOrEqual(1.8);
  });

  it("ningún equivalente apunta a un tono que el tema vuelve a cambiar por uno que no se ve", () => {
    // Solo los tonos de datos: las superficies del tema también se escriben con `var()` y son fondo, no marca.
    const deDatos = [...CAMBIOS].filter(([token]) => !/surface|text|primary|border|bg/.test(token));
    expect(deDatos.length).toBeGreaterThanOrEqual(8);
    for (const [, destino] of deDatos) expect(contraste(enOscuro(destino), superficie)).toBeGreaterThanOrEqual(3);
  });
});
