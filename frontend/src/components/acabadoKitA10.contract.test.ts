import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

// A10 y G9 (segunda pasada de Procesamiento): defectos de CSS del kit que cada módulo compensaba en local.

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.resolve(AQUI, "..");
const leer = (rel: string) => fs.readFileSync(path.join(SRC, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Selectores de una lista separada por comas, sin partir las comas de dentro de `:not(...)` o `:is(...)`. */
function separarSelectores(lista: string): string[] {
  const partes: string[] = [];
  let nivel = 0;
  let actual = "";
  for (const c of lista) {
    if (c === "(") nivel += 1;
    if (c === ")") nivel -= 1;
    if (c === "," && nivel === 0) {
      partes.push(actual.trim());
      actual = "";
    } else actual += c;
  }
  if (actual.trim()) partes.push(actual.trim());
  return partes;
}

/** Reglas cuyo selector casa con `patron`, con su cuerpo. */
function reglas(css: string, patron: RegExp): { selector: string; cuerpo: string }[] {
  const salida: { selector: string; cuerpo: string }[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(css))) {
    const selector = m[1].trim();
    if (patron.test(selector)) salida.push({ selector, cuerpo: m[2] });
  }
  return salida;
}

describe("kit-buttons: aria-disabled no se ve activo al pasar el puntero (A10)", () => {
  const css = leer("components/kit-buttons.css");

  test("el aspecto deshabilitado del primario y del secundario cubre el hover con aria-disabled", () => {
    // theme.css pinta `.pulso-button--primary:hover:not(:disabled)` con la misma especificidad que la regla de
    // deshabilitado del kit y carga después: sin una regla más específica para el hover, el primario se encendía.
    const deshabilitado = reglas(css, /\[aria-disabled="true"\]/).filter((r) => /--primary/.test(r.selector) && /:hover/.test(r.selector));
    expect(deshabilitado.length, "regla de hover con aria-disabled").toBeGreaterThan(0);
    expect(deshabilitado[0].cuerpo).toMatch(/background:\s*var\(--pulso-control-disabled-bg\)/);
    expect(deshabilitado[0].cuerpo).toMatch(/color:\s*var\(--pulso-control-disabled-fg\)/);
  });

  test("ningún hover del kit se aplica a un botón con aria-disabled", () => {
    const hovers = reglas(css, /:hover:not\(/).flatMap((r) => separarSelectores(r.selector)).filter((s) => /:hover:not\(/.test(s));
    expect(hovers.length).toBeGreaterThan(0);
    const sinExcluir = hovers.filter((s) => !/aria-disabled/.test(s));
    expect(sinExcluir).toEqual([]);
  });

  test("Validación > Cierre ya no compensa el hover en local", () => {
    expect(leer("features/validacion/cierre/cierre.css")).not.toContain("pulso-ci-cerrar");
  });
});

describe("ListaPartes: la elegida sin franja lateral (G9)", () => {
  const css = leer("components/ListaPartes.css");

  test("sin pseudo-elemento de barra ni hueco reservado para ella", () => {
    expect(css).not.toMatch(/lista-partes-fila[^{]*::before/);
    expect(reglas(css, /^\.pulso-lista-partes-fila$/)[0].cuerpo).not.toMatch(/\+\s*3px/);
  });

  test("la elegida se marca con el fondo y el color del rótulo", () => {
    expect(reglas(css, /^\.pulso-lista-partes-fila\.is-elegida$/)[0].cuerpo).toMatch(/background:\s*var\(--lista-partes-acento-suave\)/);
    expect(reglas(css, /is-elegida \.pulso-lista-partes-rotulo/)[0].cuerpo).toMatch(/color:\s*color-mix\(in srgb, var\(--lista-partes-acento\)/);
  });
});

describe("Alert: las acciones en fila propia no salen del aviso (A10)", () => {
  test("bajo 640 px la sangría va por dentro del ancho", () => {
    const css = fs.readFileSync(path.join(SRC, "components/alert.css"), "utf8");
    const bloque = css.slice(css.indexOf("@container (max-width: 639px)"));
    const acciones = reglas(bloque, /^\.pulso-alert-acciones$/)[0].cuerpo;
    expect(acciones).toMatch(/flex-basis:\s*100%/);
    expect(acciones).toMatch(/box-sizing:\s*border-box/);
    expect(acciones).toMatch(/margin-inline-start:\s*0/);
    expect(acciones).toMatch(/padding-inline-start:\s*26px/);
  });
});
