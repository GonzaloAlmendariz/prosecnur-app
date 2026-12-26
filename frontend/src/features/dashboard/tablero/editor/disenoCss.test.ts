/**
 * Acabado de Diseño que se lee en la hoja: las tres columnas ocupan el alto y desplazan lo suyo, los
 * menús son rectos, las pestañas responden al puntero y el tono del módulo no llega al indicador de sección del shell.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (rel: string) => readFileSync(path.join(aqui, rel), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tablero = leer("../tablero.css");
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
  // Marco del editor (T1 de la auditoría del editor, E5 y E18): el cuerpo del módulo no desplaza en edición; las tres
  // columnas ocupan el alto que queda y cada una desplaza lo suyo. Nada se pega, porque nada las mueve.
  it("Diseño ocupa el alto del cuerpo y las columnas llenan su fila de la rejilla", () => {
    const edicion = regla(tablero, '.tablero-diseno[data-vista="edicion"] {');
    expect(edicion).toContain("height: 100%");
    expect(edicion).toMatch(/min-height: \d+px/);
    const zonas = regla(tablero, ".tablero-zonas {");
    expect(zonas).toContain("grid-template-rows: auto minmax(0, 1fr)");
    expect(zonas).toContain("min-height: 0");
    expect(regla(tablero, ".tablero-zona {")).toMatch(/flex-direction: column[\s\S]*min-height: 0/);
    expect(tablero).not.toMatch(/\.tablero-zona-(biblioteca|inspector)[^{]*\{[^}]*position: sticky/);
  });

  it("los anchos son fijos por régimen: 280, resto y 320; 296 bajo 1280", () => {
    expect(regla(tablero, ".tablero-zonas {")).toContain("grid-template-columns: minmax(0, 1fr) 320px");
    expect(regla(tablero, '.tablero-zonas[data-biblioteca="abierta"]:has(> .tablero-zona-biblioteca) {')).toContain(
      "grid-template-columns: 280px minmax(0, 1fr) 320px",
    );
    expect(tablero).toMatch(/@media \(max-width: 1279px\)[\s\S]*grid-template-columns: minmax\(0, 1fr\) 296px/);
  });

  it("la página desplaza dentro del lienzo y el inspector ocupa siempre el alto completo", () => {
    expect(regla(tablero, ".tablero-zona-lienzo .tablero-lienzo-area {")).toMatch(/min-height: 0[\s\S]*overflow-y: auto/);
    expect(regla(tablero, ".tablero-zona-lienzo .tablero-barra-lienzo {")).toContain("position: static");
    const insp = regla(inspector, ".tablero-zona-inspector > .tablero-insp.pulso-panel {");
    expect(insp).toContain("flex: 1 1 auto");
    expect(insp).toContain("max-height: none");
    // La fila de pestañas no se pega ni pinta su franja dentro del marco.
    expect(regla(tablero, '.tablero-diseno[data-vista="edicion"] .tablero-fila-paginas > .tablero-paginas::after {')).toContain("content: none");
  });

  it("a poca altura la barra comparte fila con las pestañas y las columnas laterales empiezan arriba", () => {
    expect(tablero).toMatch(/@media \(max-height: 720px\)[\s\S]*"biblioteca fila inspector"/);
    expect(tablero).toMatch(/@media \(max-height: 720px\)[\s\S]*"fila inspector"/);
  });

  it("la biblioteca y el inspector llevan 16 a los lados y 12 arriba", () => {
    expect(regla(biblioteca, ".tablero-bib-cab {")).toContain("padding: var(--pulso-space-3) var(--pulso-space-4)");
    expect(regla(biblioteca, ".tablero-bib-cuerpo {")).toContain("padding: 0 var(--pulso-space-4) var(--pulso-space-3)");
    expect(regla(inspector, ".tablero-insp-cab {")).toContain("padding: var(--pulso-space-3) var(--pulso-space-4)");
    expect(regla(inspector, ".tablero-insp-cuerpo {\n  flex")).toContain("var(--pulso-space-4) var(--pulso-space-3)");
  });
});

describe("la biblioteca no se desplaza a lo ancho", () => {
  // Prueba con un estudio real (2026-11-26): "MÓDULO C. GOBIERNO Y GESTIÓN DE LA UNIVERSIDAD" no se partía (el botón
  // que pliega la sección hereda `white-space: nowrap`), la lista medía 75 px más que su columna y, desplazada a lo
  // ancho, se leía recortada por la izquierda ("ntimiento informado", "LO A. INFORMACIÓN GENERAL").
  it("el cuerpo no desplaza a lo ancho y el nombre de una sección se parte en líneas", () => {
    expect(regla(biblioteca, ".tablero-bib-cuerpo {")).toMatch(/overflow-x: hidden/);
    const plegar = regla(biblioteca, ".tablero-bib-grupo-plegar {");
    expect(plegar).toMatch(/white-space: normal/);
    expect(regla(biblioteca, ".tablero-bib-grupo-nombre {")).toMatch(/overflow-wrap: anywhere/);
  });
});

describe("controles de Diseño", () => {
  it("una fila de menú no es una píldora y la apagada no usa el disabled nativo", () => {
    expect(regla(tablero, ".tablero-menu-opcion {")).not.toMatch(/radius-chip/);
    expect(tablero).not.toMatch(/\.tablero-menu-opcion[^{,]*:disabled/);
    expect(tablero).toContain('.tablero-menu-opcion[aria-disabled="true"] {');
  });

  it("la pestaña que no está abierta responde al puntero con un fondo claro, sin filete", () => {
    expect(regla(pestanas, "  .tablero-pestana:not(.is-activa):hover {")).toMatch(/color: var\(--pulso-text\);\s*background: color-mix/);
  });

  it("las pestañas de página se ven como el segmentado del kit: pastilla blanca sobre carril gris (D3)", () => {
    expect(regla(pestanas, ".tablero-pestanas {")).toMatch(/background: var\(--pulso-surface-3\)/);
    expect(regla(pestanas, ".tablero-pestanas.pulso-gliding-tab-list {")).toMatch(/--pulso-gliding-indicator-bg: var\(--pulso-surface\)/);
    expect(pestanas).not.toMatch(/inset 0 -2px 0/);
  });

  it("la elegida de la galería lleva el acento pleno en el borde y en el filete", () => {
    expect(regla(galeria, ".tablero-galeria-tipo.pulso-tarjeta-accionable.is-seleccionada {")).toMatch(/border-color: var\(--module-accent[\s\S]*box-shadow: inset 0 0 0 1px var\(--module-accent/);
  });

  it("las tarjetas de bloques miden lo mismo en todas las familias, en una rejilla pareja", () => {
    expect(regla(biblioteca, ".tablero-bib-tipos {")).toMatch(/grid-auto-rows: \d+px/);
    expect(biblioteca).not.toMatch(/\.is-ancha/);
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

describe("barra del lienzo en una columna angosta", () => {
  it("con un bloque elegido los botones del extremo quedan en su ícono; sin selección conservan el texto", () => {
    const i = tablero.indexOf("@container lienzo (max-width: 960px)");
    expect(i).toBeGreaterThan(0);
    expect(tablero.slice(i)).toContain(".tablero-barra-lienzo-sel:not(.is-pagina) ~ .tablero-barra-lienzo-extremo .tablero-acomodar-texto");
  });
});
