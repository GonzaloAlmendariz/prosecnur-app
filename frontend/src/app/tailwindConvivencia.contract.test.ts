import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";

/**
 * Tailwind 4 convive con el CSS propio sin cambiar ninguna superficie (tailwind.css).
 *
 * Tailwind genera una regla por cada palabra del código que coincide con una utilidad. Si una clase propia se
 * llamara `hidden`, `container` o `border`, el elemento que la lleva recibiría además la regla de Tailwind y
 * cambiaría su aspecto sin que nadie tocara su hoja. Este contrato junta las clases que la app declara (selectores
 * de sus hojas y literales de `className`) y comprueba que ninguna es una utilidad de Tailwind.
 */

const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const requerir = createRequire(import.meta.url);

function* archivos(dir: string, extensiones: RegExp): Generator<string> {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) yield* archivos(ruta, extensiones);
    else if (extensiones.test(e.name) && !/\.test\.tsx?$/.test(e.name)) yield ruta;
  }
}

function clasesDeLasHojas(): Set<string> {
  const clases = new Set<string>();
  for (const archivo of archivos(SRC, /\.css$/)) {
    const sinComentarios = fs.readFileSync(archivo, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    // Solo selectores: lo que va antes de cada `{`, sin valores de propiedades como `0.5`.
    for (const bloque of sinComentarios.split("{")) {
      const selector = bloque.slice(bloque.lastIndexOf("}") + 1).slice(bloque.lastIndexOf(";") + 1);
      for (const m of selector.matchAll(/\.(-?[A-Za-z_][A-Za-z0-9_-]*)/g)) clases.add(m[1]);
    }
  }
  return clases;
}

/**
 * La librería de vidrio (prueba de Material de campo) se escribe con utilidades de Tailwind a propósito:
 * es lo único que las usa como clases, y se copia tal cual. Queda fuera del guard.
 */
const LIBRERIA_DE_VIDRIO = path.join(SRC, "vendor", "liquid-glass") + path.sep;

function clasesDeLosComponentes(): Set<string> {
  const clases = new Set<string>();
  for (const archivo of archivos(SRC, /\.tsx$/)) {
    if (archivo.startsWith(LIBRERIA_DE_VIDRIO)) continue;
    const texto = fs.readFileSync(archivo, "utf8");
    for (const m of texto.matchAll(/className=(?:"([^"]*)"|\{`([^`]*)`\})/g)) {
      const estatico = (m[1] ?? m[2] ?? "").replace(/\$\{[^}]*\}/g, " ");
      for (const clase of estatico.split(/\s+/)) if (/^[A-Za-z_-][A-Za-z0-9_-]*$/.test(clase)) clases.add(clase);
    }
  }
  return clases;
}

async function compilador() {
  const hoja = fs.readFileSync(path.join(SRC, "app/tailwind.css"), "utf8");
  return compile(hoja, {
    base: path.join(SRC, "app"),
    async loadStylesheet(id: string, base: string) {
      const ruta = id.startsWith(".") ? path.resolve(base, id) : requerir.resolve(id);
      return { path: ruta, base: path.dirname(ruta), content: fs.readFileSync(ruta, "utf8") };
    },
  });
}

function utilidadesGeneradas(css: string): string[] {
  const inicio = css.indexOf("@layer utilities");
  if (inicio < 0) return [];
  const capa = css.slice(inicio);
  return [...new Set([...capa.matchAll(/\.((?:\\.|[A-Za-z0-9_-])+)/g)].map((m) => m[1].replace(/\\(.)/g, "$1")))];
}

describe("Tailwind convive con las clases propias", () => {
  it("el guard ve una utilidad cuando una clase se llama como ella", async () => {
    const { build } = await compilador();
    expect(utilidadesGeneradas(build(["hidden", "pulso-panel"]))).toEqual(["hidden"]);
  });

  it("los tokens --pulso-* llegan al tema: bg-primary usa var(--pulso-primary)", async () => {
    const { build } = await compilador();
    expect(build(["bg-primary"])).toContain("background-color: var(--pulso-primary)");
  });

  it("ninguna clase de la app es una utilidad de Tailwind", async () => {
    const clases = new Set([...clasesDeLasHojas(), ...clasesDeLosComponentes()]);
    expect(clases.size).toBeGreaterThan(1000);
    const { build } = await compilador();
    expect(utilidadesGeneradas(build([...clases]))).toEqual([]);
  });
});
