/**
 * Reglas de la hoja de la superficie publicada que happy-dom no aplica y que
 * el QA visual de la etapa E1 encontró rotas.
 *
 * - Hallazgo 3 (C2): las filas de un bloque de barras se estiraban para
 *   igualar el alto del vecino de fila. Las filas no se reparten el alto: su
 *   ritmo crece hasta un tope y el conjunto queda centrado en el cuerpo
 *   (matriz de robustez, `robustezCss.test.ts`).
 * - Hallazgo 4: el título del bloque es el enunciado completo, recortado a
 *   dos líneas por CSS.
 * - Hallazgo 9: la barra de filtros queda fija arriba en todos los anchos.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AZULES } from "../modelo/paletas";

const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "bloques.css"), "utf8");
const tema = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "../lector/publicado/tema.css"), "utf8");

/** Cuerpo de la primera regla cuyo selector es exactamente `selector`. */
function regla(selector: string): string {
  const sinComentarios = hoja.replace(/\/\*[\s\S]*?\*\//g, "");
  const re = new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  const m = re.exec(sinComentarios);
  if (!m) throw new Error(`sin regla ${selector}`);
  return m[2];
}

describe("hoja de los bloques", () => {
  it("las filas de barras no se reparten el alto del bloque: crecen hasta un tope y el conjunto queda centrado", () => {
    const r = regla(".tb-barras");
    // Cada fila mide lo suyo: ninguna se estira (el runner lo mide como `capacity-drift`).
    expect(r).toMatch(/grid-auto-rows:\s*min-content/);
    expect(r).not.toMatch(/align-content:\s*stretch/);
    expect(r).not.toMatch(/grid-auto-rows:\s*(1fr|minmax)/);
    // Lo que crece es el aire entre filas, y solo hasta que la lista mide su tope por fila: nunca se reparte todo el
    // alto, y la lista nunca mide menos que sus filas.
    expect(hoja).toMatch(
      /\n\.tb-barras \{\s*flex:\s*100 1 auto;\s*max-height:\s*calc\(var\(--tb-filas, 6\) \* var\(--tb-ritmo-tope\)\);\s*min-height:\s*min-content;\s*align-content:\s*space-evenly;/,
    );
  });

  it("pocas barras en una caja alta: paso máximo entre 56 y 64 px y el grupo centrado, sobrante arriba y abajo (2026-11-27)", () => {
    const tope = Number(hoja.match(/contenido\) \.tb-barras \{[^}]*--tb-ritmo-tope:\s*(\d+)px;/)?.[1]);
    expect(tope).toBeGreaterThanOrEqual(56);
    expect(tope).toBeLessThanOrEqual(64);
    expect(hoja).not.toMatch(/--tb-ritmo-tope:\s*88px/);
    // Sin quitar el separador de arriba: los dos reparten el sobrante y el grupo queda centrado, no pegado arriba.
    expect(hoja).not.toMatch(/\.tb-bloque-cuerpo:has\(\.tb-barras\)::before \{ content: none; \}/);
  });

  it("el mapa: leyenda centrada y ranking sin pista, en la rampa del tablero (ítem 20, 2026-11-27)", () => {
    expect(regla(".tb-mapa-cabeza > .tb-mapa-leyenda")).toMatch(/justify-content:\s*center/);
    const barra = hoja.match(/\.tb-mapa\[data-lado="si"\] \.tb-mapa-numeros > li > \.tb-mapa-barra \{([^}]*)\}/)?.[1] ?? "";
    expect(barra).not.toMatch(/background/);
    expect(barra).toMatch(/border-left:\s*1px solid var\(--tb-borde-fuerte\)/);
    expect(hoja).not.toMatch(/tb-mapa-tono, var\(--tb-seq-4, var\(--pulso-data-seq/);
  });

  it("no parte palabras con guion en bloques estrechos (QA E2, m7)", () => {
    expect(hoja).not.toMatch(/hyphens:\s*auto/);
    expect(regla(".tb-barra-rot")).toMatch(/hyphens:\s*manual/);
  });

  it("el título se recorta a dos líneas", () => {
    expect(regla(".tb-bloque-titulo")).toMatch(/-webkit-line-clamp:\s*2/);
  });

  it("las barras de un solo tono parten del tono 1 de la categórica del tablero, no del azul de acento", () => {
    // Manual de estética del tablero (26 nov 2026): el mismo tono en editor, vista previa, láminas y tablero publicado,
    // porque todos leen `--tb-barra` de esta hoja. El token trae su valor para el tema oscuro (`tokens-datos.css`),
    // así que el tema ya no pone una partida propia.
    const sinComentarios = hoja.replace(/\/\*[\s\S]*?\*\//g, "");
    const barra = /--tb-barra:\s*([^;]+);/.exec(sinComentarios)?.[1] ?? "";
    expect(barra).toContain("var(--pulso-tablero-cat-1)");
    expect(barra).not.toContain("--pulso-data-seq-4");
    expect(tema).not.toMatch(/--tb-barra-de-partida/);
    expect(hoja).not.toMatch(/#[0-9a-fA-F]{6}\b/);
  });

  it("las barras no llevan pista y la tarjeta no lleva borde visible", () => {
    const sinComentarios = hoja.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(/\.tb-barra-pista \{([^}]*)\}/.exec(sinComentarios)?.[1]).not.toMatch(/background/);
    expect(/\n\.tb-bloque \{([^}]*)\}/.exec(sinComentarios)?.[1]).toMatch(/border:\s*1px solid transparent/);
  });

  it("con movimiento reducido nada se mueve tampoco dentro de una escena o una lámina (el tablero publicado no carga la regla de la app)", () => {
    const sinComentarios = hoja.replace(/\/\*[\s\S]*?\*\//g, "");
    expect(sinComentarios).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*\.tb-pagina \*,\s*\.tb-lam \*,\s*\.tb-filtros \* \{ animation: none !important; transition: none !important; \}/);
    expect(sinComentarios).toMatch(/:is\(\.tb-pagina, \.tb-esc-marco\)\[data-movimiento="reducido"\] \* \{ animation: none !important; transition: none !important; \}/);
  });

  it("cabecera, cuerpo y pie del bloque comparten el margen de los lados y cierran con el mismo aire arriba y abajo", () => {
    expect(regla(".tb-bloque-cab")).toMatch(/padding:\s*12px 16px 4px/);
    expect(regla(".tb-bloque-cuerpo")).toMatch(/padding:\s*8px 16px/);
    expect(hoja).toMatch(/\.tb-bloque-pie \{ flex: none; padding: 0 16px 12px;/);
  });

  it("elegir una opción del segmentado no cambia su peso: el control no cambia de ancho", () => {
    expect(regla(":is(.tb-segmentado, .tb-mapa-medida) > button.is-activo")).not.toMatch(/font/);
  });

  // La igualdad entre la pestaña del publicado y la de la app ya no se mide aquí regla por regla: desde el
  // 2026-11-24 las dos salen del mismo componente y la misma hoja (`envoltura/`), y lo vigila
  // `contratos/envolturaUnica.contract.test.ts`, que falla si el visor vuelve a declarar una pestaña propia.

  it("la barra de filtros es fija arriba sin depender del ancho", () => {
    const r = regla(".tb-filtros");
    expect(r).toMatch(/position:\s*sticky/);
    expect(r).toMatch(/top:\s*0/);
    expect(hoja).not.toMatch(/@media[^{]*\{[^}]*\.tb-filtros\s*\{[^}]*position:\s*(static|relative)/);
  });
});
