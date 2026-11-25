/**
 * Lo que se lee en las hojas de la galería de tipos:
 * - a 1024 la fila del inspector recortaba "Cifra destacada" (QA de E3): el nombre parte línea entre palabras;
 * - la fila del inspector y el panel conservan su marco con uno o con muchos tipos, con cifras o sin ellas (C2);
 * - las tarjetas no llevan recuadro doble: el único marco es la caja de la miniatura.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { CAJA_DE_LA_MINIATURA } from "./galeria/MiniaturaDeTipo";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => readFileSync(path.join(aqui, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = leer("galeria.css");
const panel = leer("galeria/panel.css");

function regla(texto: string, inicio: string): string {
  const i = `\n${texto}`.indexOf(`\n${inicio}`);
  if (i < 0) throw new Error(`sin regla ${inicio}`);
  return texto.slice(i, texto.indexOf("}", i));
}

describe("nombre del tipo en la fila del inspector", () => {
  it("parte línea solo entre palabras, nunca dentro de una (QA E3)", () => {
    const r = regla(hoja, ".tablero-galeria-pie .pulso-tarjeta-accionable__principal,");
    expect(r).toMatch(/white-space:\s*normal/);
    expect(r).toMatch(/overflow-wrap:\s*normal/);
    expect(r).not.toMatch(/overflow-wrap:\s*anywhere|word-break:\s*break-all/);
    expect(r).toMatch(/min-width:\s*0/);
    expect(regla(hoja, ".tablero-galeria-pie {")).toMatch(/min-width:\s*0/);
  });
});

describe("marco de la galería (C2)", () => {
  it("la fila del inspector tiene siempre cuatro columnas iguales: no depende de cuántos tipos sirven", () => {
    const r = regla(hoja, ".tablero-galeria {");
    expect(r).toMatch(/grid-template-columns:\s*repeat\(4, minmax\(0, 1fr\)\)/);
    expect(r).toMatch(/grid-auto-rows:\s*1fr/);
  });

  it("la miniatura del panel tiene caja de proporción fija: mide lo mismo con cifras, en espera y con pictograma", () => {
    const r = regla(panel, ".tablero-gal-mini {");
    expect(r).toMatch(new RegExp(`aspect-ratio:\\s*${CAJA_DE_LA_MINIATURA.ancho} / ${CAJA_DE_LA_MINIATURA.alto}`));
    expect(r).toMatch(/overflow:\s*hidden/);
    const caja = regla(panel, ".tablero-gal-mini-caja {");
    expect(caja).toContain(`width: ${CAJA_DE_LA_MINIATURA.ancho}px`);
    expect(caja).toContain(`height: ${CAJA_DE_LA_MINIATURA.alto}px`);
    expect(caja).toMatch(/transform:\s*scale\(var\(--tablero-gal-escala/);
  });

  it("las tarjetas del panel van en filas del mismo alto; el desplazamiento es del cuerpo del sideover del kit (C4)", () => {
    expect(regla(panel, ".tablero-gal-rejilla {")).toMatch(/grid-auto-rows:\s*1fr/);
    // El panel no pone otro dueño de desplazamiento dentro del cuerpo del kit.
    expect(panel).not.toMatch(/overflow(-y)?:\s*(auto|scroll)/);
    expect(regla(panel, ".pulso-sideover.tablero-gal-panel {")).toMatch(/width:\s*min\(432px, 92vw\)/);
  });
});

describe("tono", () => {
  it("la tarjeta del panel no tiene recuadro propio: el marco es la caja de su miniatura", () => {
    const r = regla(panel, ".tablero-gal-tipo,\n.tablero-gal-tipo.pulso-tarjeta-accionable {");
    expect(r).toMatch(/border:\s*0/);
    expect(r).toMatch(/background:\s*transparent/);
    expect(regla(panel, ".tablero-gal-tipo.pulso-tarjeta-accionable.is-seleccionada > .tablero-gal-mini {")).toMatch(/box-shadow: inset 0 0 0 2px var\(--module-accent\)/);
  });

  it("nada se mueve dentro de una miniatura, y el panel entra con el movimiento del kit, sin uno propio", () => {
    expect(regla(panel, ".tablero-gal-mini-caja *,")).toMatch(/animation:\s*none !important/);
    expect(panel).not.toMatch(/@keyframes/);
  });

  it("los colores salen de tokens", () => {
    for (const texto of [hoja, panel]) expect(texto).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});
