/**
 * Regresión de la segunda prueba con un estudio real (2026-11-25): en las páginas, el cruce apilado por grupo salía sin
 * barras. La regla de la escala que engrosa la pista (`.tb-escala-pista { min-height: clamp(22px, calc(var(--tb-paso) *
 * 0.46), 40px) }`) alcanza también la pista del cruce y de la batería comparada, que no viven dentro de `.tb-escala` y
 * no tienen `--tb-paso`: sin la variable, la declaración entera queda inválida, pisa el mínimo de 22 px y la pista mide
 * 0 px (sus capas son absolutas). En las escenas sí había `--tb-paso` y se veía bien.
 *
 * Regla: toda variable de medida que una hoja de los bloques lee con `var()` (paso, alto, filas, grosor y parecidas)
 * lleva su valor de respaldo, salvo que la declare la misma regla, la raíz de la superficie o un ancestro que su selector
 * nombra (`.tb-escala .tb-seg` puede leer el `--tb-paso` de `.tb-escala`; `.tb-escala-pista`, que también vive en el
 * cruce, no). happy-dom no aplica estas hojas: se revisa el texto.
 */
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const HOJAS = ["bloques.css", ...readdirSync(path.join(aqui, "comparado")).filter((f) => f.endsWith(".css")).map((f) => `comparado/${f}`)];

/** Variables de medida: las que dependen de la celda, del bloque o de la escena, no del tema. */
const DE_MEDIDA = /^--tb-(paso|paso-min|paso-letra|alto[a-z-]*|filas|cols|g|n|i|fila|separacion|barra-grosor[a-z-]*|barra-rot-tamano|barra-cifra-tamano|mapa-min|radar-[a-z]+|filacmp-cifra|ritmo-tope)$/;

/** Las reglas más internas de una hoja (sin comentarios): selector y cuerpo. */
function reglas(css: string): { selector: string; cuerpo: string }[] {
  const limpio = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: { selector: string; cuerpo: string }[] = [];
  const re = /([^{}]*)\{([^{}]*)\}/g;
  for (let m = re.exec(limpio); m; m = re.exec(limpio)) out.push({ selector: m[1].trim(), cuerpo: m[2] });
  return out;
}

/**
 * Hijos que el marcado pone siempre dentro de quien declara la variable aunque el selector no lo nombre:
 * `Radar.tsx` (`.tb-radar-marco > .tb-radar-dibujo`) y `Mapa.tsx` (`.tb-mapa > .tb-mapa-marco`).
 */
const SIEMPRE_DENTRO: Readonly<Record<string, string>> = { "tb-radar-dibujo": "tb-radar-marco", "tb-mapa-marco": "tb-mapa" };

/** La primera clase del último compuesto de un selector: `.tb-barras` en `:where(.tb-celda) .tb-barras[data-x]`. */
function claseDeclarante(selector: string): string | null {
  const ultimo = selector.split(",").map((s) => s.trim().split(/\s+|>/).filter(Boolean).pop() ?? "");
  const m = /\.(tb-[a-z0-9-]+)/.exec(ultimo[ultimo.length - 1] ?? "");
  return m ? m[1] : null;
}

/** Usos sin respaldo de variables de medida que ni la regla ni un ancestro que su selector nombra declaran. */
export function medidasSinRespaldo(css: string): string[] {
  const todas = reglas(css);
  // Quién declara cada variable: la raíz de la superficie (siempre ancestro) o la clase de un bloque.
  const declarantes = new Map<string, Set<string>>();
  let deRaiz = new Set<string>();
  for (const { selector, cuerpo } of todas) {
    const vars = [...cuerpo.matchAll(/(--tb-[a-z0-9-]+)\s*:/g)].map((m) => m[1]);
    if (/^:where\(\.tb-tablero\b/.test(selector)) deRaiz = new Set([...deRaiz, ...vars]);
    const clase = claseDeclarante(selector);
    if (!clase) continue;
    for (const v of vars) declarantes.set(v, new Set([...(declarantes.get(v) ?? []), clase]));
  }
  const faltan: string[] = [];
  for (const { selector, cuerpo } of todas) {
    const declaradas = new Set([...cuerpo.matchAll(/(--tb-[a-z0-9-]+)\s*:/g)].map((m) => m[1]));
    for (const m of cuerpo.matchAll(/var\(\s*(--tb-[a-z0-9-]+)\s*\)/g)) {
      const v = m[1];
      if (!DE_MEDIDA.test(v) || declaradas.has(v) || deRaiz.has(v)) continue;
      // Dentro de quien la declara: el selector nombra esa clase entera (`.tb-escala`, no `.tb-escala-pista`).
      const propia = claseDeclarante(selector);
      const conAncestro = propia && SIEMPRE_DENTRO[propia] ? `${selector} .${SIEMPRE_DENTRO[propia]}` : selector;
      const dentro = [...(declarantes.get(v) ?? [])].some((c) => new RegExp(`\\.${c}(?![\\w-])`).test(conAncestro));
      if (!dentro) faltan.push(`${selector}: ${v}`);
    }
  }
  return faltan;
}

describe("variables de medida con respaldo", () => {
  it("el detector ve la regla que dejó al cruce sin barras", () => {
    expect(medidasSinRespaldo(".a .tb-escala-pista { min-height: clamp(22px, calc(var(--tb-paso) * 0.46), 40px); }")).toEqual([".a .tb-escala-pista: --tb-paso"]);
    expect(medidasSinRespaldo(".a { --tb-paso: 3px; height: var(--tb-paso); }")).toEqual([]);
    expect(medidasSinRespaldo(".a { height: var(--tb-paso, 0px); color: var(--tb-texto); }")).toEqual([]);
    expect(medidasSinRespaldo(".x .tb-escala { --tb-paso: 3px; } .x .tb-escala .tb-seg { height: var(--tb-paso); } .x .tb-escala-pista { height: var(--tb-paso); }")).toEqual([".x .tb-escala-pista: --tb-paso"]);
  });

  it.each(HOJAS)("%s: cada variable de medida leída tiene respaldo o se declara en su regla", (hoja) => {
    expect(medidasSinRespaldo(readFileSync(path.join(aqui, hoja), "utf8"))).toEqual([]);
  });
});
