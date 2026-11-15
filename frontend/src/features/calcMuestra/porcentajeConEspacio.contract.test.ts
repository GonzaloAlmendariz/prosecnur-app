import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { fmtPct } from "./sharedCore";
import { fmtStackPct } from "./universidad/marco/marcoCharts";

/**
 * Porcentaje con espacio antes del signo, la regla de la casa: "52.6 %".
 *
 * El formato nacía pegado en `fmtPct` y en decenas de textos armados a mano
 * ("Con asistencia del {tasa}%"). El barrido mira las líneas de código del
 * feature (sin comentarios) y busca un dígito, una llave o un paréntesis
 * pegado al "%". Quedan fuera las líneas que arman CSS (anchos, posiciones,
 * mezclas de color), donde el "%" es una unidad y no se lee.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));

function archivos(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === "__tests__" ? [] : archivos(completo);
    return /\.tsx?$/.test(e.name) && !/\.test\./.test(e.name) ? [completo] : [];
  });
}

const rel = (f: string) => path.relative(aqui, f).split(path.sep).join("/");

/** Líneas que arman CSS: el "%" es unidad, no texto. */
const CSS = /\b(left|right|top|bottom|width|height|minWidth|maxWidth|paddingInline\w*)\s*[:=]|color-mix|--[\w-]+["']?\s*:|const (x|w|ancho) = |\? "0%"|`\$\{\(v \/ escala\)|white 0%|black 14%/;

function hallazgos(fuente: string): string[] {
  return fuente
    .replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ""))
    .split("\n")
    .map((l, i) => [i + 1, l.replace(/^\s*\/\/.*$/, "").replace(/\s\/\/ .*$/, "")] as const)
    .filter(([, l]) => /[0-9})]%/.test(l) && !CSS.test(l))
    .map(([n, l]) => `${n}: ${l.trim().slice(0, 120)}`);
}

describe("porcentaje con espacio en Cálculo de muestra", () => {
  it("el barrido ve el feature", () => {
    expect(archivos(aqui).length).toBeGreaterThan(300);
  });

  it("los formateadores centrales separan el signo", () => {
    expect(fmtPct(0.526)).toBe("52.6 %");
    expect(fmtPct(0.0001)).toBe("<0.1 %");
    expect(fmtPct(0.99996)).toBe("99.9 %");
    expect(fmtPct(null)).toBe("—");
    expect(fmtStackPct(0.487)).toBe("49 %");
  });

  it("nadie formatea porcentajes con Intl: su salida cambia con el locale del runtime", () => {
    // "en-US" pega el signo ("70.0%") y "es-PE" lo separa con un espacio duro
    // solo si el runtime trae ICU completo. Se usa `fmtPct`.
    const conIntl = archivos(aqui).filter((f) => /style:\s*["']percent["']/.test(readFileSync(f, "utf8"))).map(rel);
    expect(conIntl).toEqual([]);
  });

  it("nadie vuelve a separar lo que fmtPct ya separa", () => {
    const parches = archivos(aqui).filter((f) => /fmtPct\([^)]*\)+\.replace\(/.test(readFileSync(f, "utf8"))).map(rel);
    expect(parches).toEqual([]);
  });

  it("ningún texto pega el signo a la cifra", () => {
    const todos = archivos(aqui).flatMap((f) => hallazgos(readFileSync(f, "utf8")).map((h) => `${rel(f)}:${h}`));
    expect(todos, 'Escribe "52.6 %": espacio entre la cifra y el signo.').toEqual([]);
  });
});
