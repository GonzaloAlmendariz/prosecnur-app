import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

/**
 * El primario de un diálogo en portal lleva el tono de Monitoreo.
 *
 * `--pulso-button-accent` se abre en `.mon-workbench`; un portal a body queda
 * fuera y el token cae al valor de theme.css, que es marino (B12 de la
 * auditoría estética 2026-12-09). La raíz de cada portal del módulo tiene que
 * declarar el token en alguna hoja del módulo (la lista común vive en
 * monitoreoShell.css; los perfiles declaran sus propios portales).
 */
const raiz = path.resolve(__dirname, "..");

function archivos(dir: string, ext: RegExp): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(p, ext);
    return ext.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [p] : [];
  });
}

/** Los selectores de las reglas que declaran el acento con el tono del módulo. */
function selectoresConAcento(): string[] {
  const css = archivos(raiz, /\.css$/).map((f) => fs.readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "")).join("\n");
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter((m) => /--pulso-button-accent:\s*var\(--pulso-module-monitoring\)/.test(m[2]))
    .flatMap((m) => m[1].split(",").map((s) => s.trim()));
}

describe("el acento del módulo alcanza a los portales", () => {
  const selectores = selectoresConAcento();

  it("la lista común existe en monitoreoShell.css", () => {
    expect(selectores).toContain(".fuentes-conectar-fondo");
  });

  it("cada componente con createPortal tiene su raíz con el acento", () => {
    const conPortal = archivos(raiz, /\.tsx$/).filter((f) => /createPortal\(/.test(fs.readFileSync(f, "utf8")));
    expect(conPortal.length).toBeGreaterThan(0);
    const faltan = conPortal.filter((f) => {
      const clases = [...fs.readFileSync(f, "utf8").matchAll(/className=\{?[`"]([a-z][a-z0-9-]*)/g)].map((m) => `.${m[1]}`);
      return !clases.some((c) => selectores.includes(c));
    });
    expect(faltan.map((f) => path.relative(raiz, f))).toEqual([]);
  });
});
