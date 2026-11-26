import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Diseño al editar y Recorridos al armar tienen el mismo marco (auditoría del editor, K3): al cambiar de sección la fila
 * de pestañas y las columnas laterales no se mueven. Antes Armar medía 216 y 316 px contra 280 y 320 de Diseño, su
 * fila de pestañas 33 px contra 44, y los paneles empezaban 11 px más arriba. Los anchos viven en dos hojas; este
 * contrato falla si dejan de coincidir. A 1024x600 Diseño subía el inspector a la fila de pestañas (y 145) y Armar no
 * (y 201): ahora las dos rejillas suben su columna derecha (T8).
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const hoja = (f: string) => readFileSync(path.join(AQUI, "..", f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

/** Las declaraciones de la primera regla cuyo selector termina en `selector` (también la última de una lista). */
function regla(css: string, selector: string): string {
  const i = css.indexOf(`${selector} {`);
  if (i < 0) return "";
  return css.slice(i, css.indexOf("}", i));
}

/** El texto de la consulta `@media (max-width: Npx)`. */
function consulta(css: string, ancho: number): string {
  const i = css.indexOf(`@media (max-width: ${ancho}px)`);
  if (i < 0) return "";
  let nivel = 0;
  for (let j = css.indexOf("{", i); j < css.length; j += 1) {
    if (css[j] === "{") nivel += 1;
    if (css[j] === "}") nivel -= 1;
    if (nivel === 0) return css.slice(i, j);
  }
  return "";
}

/** El texto de la consulta `@media (max-width: Npx) and (max-height: Mpx)`. */
function consulta2(css: string, ancho: number, alto: number): string {
  return bloqueDe(css, `@media (max-width: ${ancho}px) and (max-height: ${alto}px)`);
}

/** El texto de la consulta `@media (max-height: Mpx)`. */
function consultaDeAltura(css: string, alto: number): string {
  return bloqueDe(css, `@media (max-height: ${alto}px)`);
}

function bloqueDe(css: string, cabecera: string): string {
  const i = css.indexOf(cabecera);
  if (i < 0) return "";
  let nivel = 0;
  for (let j = css.indexOf("{", i); j < css.length; j += 1) {
    if (css[j] === "{") nivel += 1;
    if (css[j] === "}") nivel -= 1;
    if (nivel === 0) return css.slice(i, j);
  }
  return "";
}

/** Las filas de un `grid-template-areas`, cada una como lista de áreas. */
const filas = (areas: string) => [...areas.matchAll(/"([^"]+)"/g)].map((m) => m[1].trim().split(/\s+/));

const columnas = (r: string) => /grid-template-columns:\s*([^;]+);/.exec(r)?.[1].trim().split(/\s+(?![^(]*\))/) ?? [];
const hueco = (r: string) => /(?:^|\s)gap:\s*([^;]+);/.exec(r)?.[1].trim() ?? null;

describe("el mismo marco en Diseño y en Armar", () => {
  const tablero = hoja("tablero.css");
  const armado = hoja("recorridos/armado.css");

  it("a 1280 px o más: las columnas laterales miden lo mismo y el hueco es el mismo", () => {
    const diseno = columnas(regla(tablero, '.tablero-zonas[data-biblioteca="abierta"]:has(> .tablero-zona-biblioteca)'));
    const arm = columnas(regla(armado, ".tablero-arm"));
    expect(diseno, "centinela: se encontró la regla de Diseño").toHaveLength(3);
    expect([arm[0], arm[2]]).toEqual([diseno[0], diseno[2]]);
    expect(hueco(regla(armado, ".tablero-arm"))).toBe(hueco(regla(tablero, ".tablero-zonas")));
  });

  it("bajo 1280 px: la columna derecha mide lo mismo que el inspector y el hueco no cambia", () => {
    const diseno = columnas(regla(consulta(tablero, 1279), '.tablero-zonas[data-biblioteca="abierta"]:has(> .tablero-zona-biblioteca)'));
    const der = diseno[diseno.length - 1];
    expect(der, "centinela: el inspector angosto").toMatch(/^\d+px$/);
    for (const ancho of [1279, 1100]) {
      const r = regla(consulta(armado, ancho), ".tablero-arm");
      expect(columnas(r)[2], `Armar bajo ${ancho + 1} px`).toBe(der);
      expect(hueco(r), `hueco bajo ${ancho + 1} px`).toBeNull();
    }
  });

  it("la fila de pestañas tiene el mismo alto en las dos secciones", () => {
    const delModulo = /--tablero-alto-pestanas:\s*([^;]+);/.exec(regla(hoja("navegacion/marco.css"), ".tablero-modulo"))?.[1];
    const deDiseno = /--tablero-alto-pestanas:\s*([^;]+);/.exec(regla(hoja("editor/pestanas.css"), ".tablero-diseno"))?.[1];
    expect(delModulo, "centinela: el alto del módulo").toBeTruthy();
    expect(delModulo).toBe(deDiseno);
  });

  it("a poca altura (1024x600): las columnas laterales suben a la fila de pestañas en las dos secciones", () => {
    // Diseño: bajo 1280 px y a poca altura, el inspector ocupa la fila de pestañas (`fila inspector`).
    const diseno = /grid-template-areas:\s*([^;]+);/.exec(regla(consulta2(tablero, 1279, 720), '.tablero-zonas[data-barra="en-pestanas"][data-biblioteca="abierta"]:has(> .tablero-zona-biblioteca)'))?.[1] ?? "";
    expect(filas(diseno), "centinela: Diseño a poca altura").toEqual([["fila", "inspector"], ["lienzo", "inspector"]]);
    // Armar: la fila de pestañas va en la rejilla y, a poca altura, solo sobre el escenario.
    const arm = /grid-template-areas:\s*([^;]+);/.exec(regla(consultaDeAltura(armado, 720), ".tablero-arm:has(> .tablero-arm-fila)"))?.[1] ?? "";
    const [arriba, abajo] = filas(arm);
    expect(arriba, "centinela: Armar a poca altura").toHaveLength(3);
    // La columna derecha empieza en la fila de pestañas en las dos: el panel y el inspector arriba y abajo.
    expect([arriba[2], abajo[2]]).toEqual(["panel", "panel"]);
    expect(arriba[1]).toBe("fila");
    expect(abajo[1]).toBe("centro");
    // Y con altura de sobra, la fila va sobre las tres columnas, como en Diseño.
    const normal = filas(/grid-template-areas:\s*([^;]+);/.exec(regla(armado, ".tablero-arm:has(> .tablero-arm-fila)"))?.[1] ?? "");
    expect(normal[0]).toEqual(["fila", "fila", "fila"]);
  });

  it("entre dos vistas con marco el cuerpo no entra deslizándose", () => {
    expect(regla(hoja("navegacion/marco.css"), ".tablero-modulo--marco > .pulso-page-frame-body[data-cambio-vista]")).toContain("animation-name: none");
  });
});
