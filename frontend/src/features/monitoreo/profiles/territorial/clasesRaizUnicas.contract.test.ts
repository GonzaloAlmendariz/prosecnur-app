import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Una clase raíz, una hoja (M11, 2026-11-15).**
 *
 * Insumos › Conexiones y Control › Conciliación usaban las dos `.mon-con` como
 * raíz. Las hojas de estilo del perfil se cargan juntas, así que la de
 * Conexiones (`grid-template-columns: minmax(0, 1fr) 300px`) se aplicaba a
 * Conciliación: sus dos paneles quedaban en dos tercios del ancho y el tercio
 * derecho vacío a 1366 y 1440. Un selector de clase suelto (`.x { … }`) se
 * declara en una sola hoja de las pestañas; dos hojas que lo declaran se pisan
 * según el orden de carga.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));
const CARPETAS = ["insumos", "modelo", "control", "avance", "mapa", "navegacion"];

export function clasesSueltas(css: string): string[] {
  const sinComentarios = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...new Set([...sinComentarios.matchAll(/^\.([a-z][a-z0-9-]*)\s*\{/gm)].map((m) => m[1]))];
}

export function repetidas(hojas: ReadonlyArray<{ nombre: string; css: string }>): Record<string, string[]> {
  const donde = new Map<string, string[]>();
  for (const hoja of hojas) {
    for (const clase of clasesSueltas(hoja.css)) donde.set(clase, [...(donde.get(clase) ?? []), hoja.nombre]);
  }
  return Object.fromEntries([...donde].filter(([, nombres]) => nombres.length > 1));
}

const HOJAS = CARPETAS.flatMap((carpeta) => readdirSync(path.join(aqui, carpeta))
  .filter((nombre) => nombre.endsWith(".css"))
  .map((nombre) => ({ nombre: `${carpeta}/${nombre}`, css: readFileSync(path.join(aqui, carpeta, nombre), "utf8") })));

describe("clases raíz de las pestañas territoriales", () => {
  it("el detector encuentra una clase suelta declarada en dos hojas", () => {
    expect(repetidas([
      { nombre: "a.css", css: ".mon-x {\n  display: grid;\n}\n.mon-x-hijo {}" },
      { nombre: "b.css", css: "/* .mon-y { } */\n.mon-x {\n  display: flex;\n}" },
    ])).toEqual({ "mon-x": ["a.css", "b.css"] });
  });

  it("recorre las hojas de las pestañas", () => {
    expect(HOJAS.length).toBeGreaterThan(20);
  });

  it("ninguna clase suelta se declara en dos hojas", () => {
    expect(repetidas(HOJAS)).toEqual({});
  });
});
