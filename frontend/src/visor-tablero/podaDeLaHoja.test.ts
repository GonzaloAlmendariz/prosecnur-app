/**
 * La poda de la hoja del visor publicado (`vite.visor.purga.ts`) no puede dejar selectores inválidos. Partía el selector
 * por toda coma: `:is(.tb-segmentado, .tb-mapa-medida) > button.is-activo`, con `.tb-segmentado` fuera del visor,
 * quedaba en `.tb-mapa-medida) > button.is-activo`, que el navegador descarta entero. El segmentado "Casos, Porcentaje"
 * del mapa publicado no marcaba la opción elegida.
 */

import { describe, expect, it } from "vitest";

import { clasesDelCodigo, partesDelSelector, podarSelector, quitarAnimacionesSinUso, quitarPropiedadesSinUso, requireDesdeVite } from "../../vite.visor.purga";

const viva = (muertas: string[]) => (c: string) => !muertas.includes(c);

describe("poda de la hoja del visor", () => {
  it("parte solo por las comas de primer nivel", () => {
    expect(partesDelSelector(":is(.a, .b) > button, .c")).toEqual([":is(.a, .b) > button", " .c"]);
    expect(partesDelSelector('.a[data-x="1,2"], .b:not(.c, .d)')).toEqual(['.a[data-x="1,2"]', " .b:not(.c, .d)"]);
  });

  it("una alternativa muerta de :is() no rompe ni mata la regla", () => {
    const sel = ":is(.tb-segmentado, .tb-mapa-medida) > button.is-activo";
    expect(podarSelector(sel, viva(["tb-segmentado"]))).toBe(sel);
  });

  it("quita la parte de primer nivel que exige una clase muerta y conserva las vivas", () => {
    expect(podarSelector(".tb-a > b, .tb-muerta > b, .tb-c", viva(["tb-muerta"]))).toBe(".tb-a > b, .tb-c");
    expect(podarSelector(".tb-muerta, .tb-muerta2 i", viva(["tb-muerta", "tb-muerta2"]))).toBeNull();
  });

  it("conserva las clases armadas en el código y quita las que solo comparten prefijo con otra", () => {
    const viva = clasesDelCodigo('a("tb-lista-pie");b(`tb-tono-${x}`);c("tb-lado-"+y);d(`${"tb-ficha"}-titulo`)');
    for (const c of ["tb-lista-pie", "tb-tono-claro", "tb-lado-izq", "tb-ficha-titulo"]) expect(viva(c)).toBe(true);
    for (const c of ["tb-lista-cab", "tb-ficha-aviso", "tb-otra"]) expect(viva(c)).toBe(false);
  });

  it("quita en cadena las propiedades que nadie nombra, y conserva las que lee la hoja o el código", () => {
    const raiz = requireDesdeVite().parse(
      ":root{--a:1px;--b:var(--a);--c:2px;--d:3px;--e:4px}.x{width:var(--d)}.y{--b:0}",
    );
    quitarPropiedadesSinUso(raiz, 'el.style.setProperty("--c", v)');
    expect(raiz.toString()).toBe(":root{--c:2px;--d:3px}.x{width:var(--d)}");
  });

  it("conserva las animaciones que la hoja usa y quita las que nadie nombra", () => {
    const raiz = requireDesdeVite().parse(
      ".x{animation:entra .2s both}.y{animation-name:sube}@keyframes entra{to{opacity:1}}@keyframes sube{to{top:0}}@keyframes sale{to{opacity:0}}@keyframes gira{to{rotate:1turn}}",
    );
    quitarAnimacionesSinUso(raiz, 'el.animate("gira")');
    const nombres = [...raiz.toString().matchAll(/@keyframes (\w+)/g)].map((m) => m[1]);
    expect(nombres).toEqual(["entra", "sube", "gira"]);
  });

  it("nunca deja paréntesis sin pareja", () => {
    const casos = [
      ":is(.x, .y) .z, .w:not(.x, .q)",
      ":where(.tb-a, .tb-b):hover, .tb-c",
      ".tb-a:has(> .tb-b, > .tb-c), :is(.tb-d,.tb-e)",
    ];
    for (const sel of casos) {
      for (const muerta of ["x", "y", "z", "w", "q", "tb-a", "tb-b", "tb-c", "tb-d", "tb-e"]) {
        const r = podarSelector(sel, viva([muerta]));
        if (r === null) continue;
        expect([...r].filter((c) => c === "(").length).toBe([...r].filter((c) => c === ")").length);
      }
    }
  });
});
