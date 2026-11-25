/**
 * Acabado de Diseño que se lee en la hoja: las tres columnas quedan pegadas en el mismo sitio en que empiezan, los
 * menús son rectos, las pestañas responden al puntero y el tono del módulo no llega al indicador de sección del shell.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => readFileSync(path.join(aqui, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tablero = leer("../tablero.css");
const lienzo = leer("lienzo.css");
const pestanas = leer("pestanas.css");
const biblioteca = leer("biblioteca/biblioteca.css");
const inspector = leer("inspector/inspector.css");
const galeria = leer("galeria.css");

function regla(texto: string, inicio: string): string {
  const i = `\n${texto}`.indexOf(`\n${inicio}`);
  if (i < 0) throw new Error(`sin regla ${inicio}`);
  return texto.slice(i, texto.indexOf("}", i));
}

describe("las tres columnas de Diseño", () => {
  it("la biblioteca, la barra del lienzo y el inspector se pegan en el mismo sitio", () => {
    expect(regla(tablero, ".tablero-zona-biblioteca,\n.tablero-zona-inspector {")).toContain("top: var(--tablero-pega)");
    expect(regla(lienzo, ".tablero-barra-lienzo {")).toContain("top: calc(var(--tablero-pega) + 1px)");
    // El mismo sitio en que empiezan: las pestañas y la separación de la sección.
    expect(regla(tablero, ".tablero-zonas {")).toContain("--tablero-pega: calc(var(--tablero-alto-pestanas) + var(--pulso-space-3))");
    expect(regla(tablero, ".tablero-diseno {\n  display: flex")).toContain("gap: var(--pulso-space-3)");
    expect(regla(pestanas, '.tablero-diseno[data-vista="edicion"] .tablero-paginas::after {')).toContain("height: var(--pulso-space-3)");
  });

  it("la biblioteca y el inspector llevan 16 a los lados y 12 arriba", () => {
    expect(regla(biblioteca, ".tablero-bib-cab {")).toContain("padding: var(--pulso-space-3) var(--pulso-space-4)");
    expect(regla(biblioteca, ".tablero-bib-cuerpo {")).toContain("padding: 0 var(--pulso-space-4) var(--pulso-space-3)");
    expect(regla(inspector, ".tablero-insp-cab {")).toContain("padding: var(--pulso-space-3) var(--pulso-space-4)");
    expect(regla(inspector, ".tablero-insp-cuerpo {\n  flex")).toContain("var(--pulso-space-4) var(--pulso-space-3)");
  });
});

describe("controles de Diseño", () => {
  it("una fila de menú no es una píldora y la apagada no usa el disabled nativo", () => {
    expect(regla(tablero, ".tablero-menu-opcion {")).not.toMatch(/radius-chip/);
    expect(tablero).not.toMatch(/\.tablero-menu-opcion[^{,]*:disabled/);
    expect(tablero).toContain('.tablero-menu-opcion[aria-disabled="true"] {');
  });

  it("la pestaña que no está abierta responde al puntero con su filete", () => {
    expect(regla(pestanas, "  .tablero-pestana:not(.is-activa):hover {")).toMatch(/color: var\(--pulso-text\);\s*box-shadow: inset 0 -2px 0/);
  });

  it("la elegida de la galería lleva el acento pleno en el borde y en el filete", () => {
    expect(regla(galeria, ".tablero-galeria-tipo.pulso-tarjeta-accionable.is-seleccionada {")).toMatch(/border-color: var\(--module-accent[\s\S]*box-shadow: inset 0 0 0 1px var\(--module-accent/);
  });

  it("las tarjetas de bloques miden lo mismo en todas las familias y la impar ocupa el renglón", () => {
    expect(regla(biblioteca, ".tablero-bib-tipos {")).toMatch(/grid-auto-rows: \d+px/);
    expect(regla(biblioteca, ".tablero-bib-tipo-tarjeta.pulso-tarjeta-accionable.is-ancha {")).toContain("grid-column: 1 / -1");
  });
});

describe("tono del módulo", () => {
  it("el interruptor lo toma en todo el módulo y el primario solo en el cuerpo, y la Vista previa queda como lo publicado", () => {
    expect(regla(tablero, ".tablero-modulo {")).toContain("--pulso-switch-accent: var(--module-accent");
    expect(regla(tablero, ".tablero-modulo {")).not.toMatch(/--pulso-primary:/);
    expect(regla(tablero, '.tablero-modulo > .pulso-page-frame-body:not(:has(.tablero-diseno[data-vista="previa"])) {')).toContain(
      "--pulso-primary: var(--module-accent",
    );
  });
});
