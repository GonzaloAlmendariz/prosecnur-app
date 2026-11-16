// D3 (sexta ronda, 16/11): la columna Duración de la Bandeja medía 72 a 88 px según el ancho y "118 h 18 min" se
// cortaba hasta 16.8 px a 1024 (cabecera "Durac…"). El texto mide 80.8 px con la fuente del sistema a 13 px (9.9 ch):
// la columna se declara una sola vez, en `ch` más el relleno de la última columna, y ningún régimen la vuelve a
// apretar. Lo que cede con la tabla angosta son Distrito y, con la ficha abierta, Día; sus cabeceras llevan la clase
// para irse con su columna.
//
// Lectura textual: happy-dom no maqueta tablas. La medida por régimen (Motivo de 138 a 346 px en los anchos de la
// matriz) se hizo con Chromium sobre este CSS.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(aqui, "bandeja.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = fs.readFileSync(path.join(aqui, "BandejaTab.tsx"), "utf8");

describe("columnas de la Bandeja (D3)", () => {
  it("Duración se declara una vez, en ch, con sitio para \"118 h 18 min\"", () => {
    const anchos = [...css.matchAll(/col\.is-duracion\s*\{\s*width:\s*([^;]+);/g)].map((m) => m[1].trim());
    expect(anchos).toHaveLength(1);
    const medida = /^calc\(([\d.]+)ch \+ (\d+)px\)$/.exec(anchos[0]);
    expect(medida).not.toBeNull();
    expect(Number(medida![1])).toBeGreaterThanOrEqual(10.5);
    // 8 px de relleno a la izquierda y 16 a la derecha (última columna).
    expect(Number(medida![2])).toBeGreaterThanOrEqual(24);
  });

  it("Distrito y Día ceden con su cabecera, por el ancho de la tabla", () => {
    expect(tsx).toMatch(/<th scope="col" className="is-distrito">Distrito<\/th>/);
    expect(tsx).toMatch(/<th scope="col" className="is-dia">Día<\/th>/);
    expect(css).toMatch(/@container mon-ban-tabla \(max-width: \d+px\)\s*\{\s*\.mon-ban\.con-inspector \.mon-ban-tabla\.is-casos col\.is-dia/);
  });
});

// N6 (séptima ronda, 16/11): con la ficha abierta, Encuestador cortaba 342 de 342 nombres ("P824, Revi…"). El
// nombre es una pieza aparte que salta a una segunda línea oculta si no cabe entero; con la tabla angosta (por el
// ancho del contenedor, no de la ventana) se manda siempre ahí y la columna lee solo códigos.
describe("Encuestador sin medio nombre (N6)", () => {
  const regla = (selector: string) => {
    const bloque = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`).exec(css);
    return bloque ? bloque[1] : "";
  };

  it("la caja del encuestador es de una línea y lo que salta de línea no se ve", () => {
    const caja = regla(".mon-ban-aplicador");
    expect(caja).toMatch(/display:\s*flex/);
    expect(caja).toMatch(/flex-wrap:\s*wrap/);
    expect(caja).toMatch(/height:\s*1\.3em/);
    expect(caja).toMatch(/overflow:\s*hidden/);
    // La línea de la celda es la de la caja: si no, se vería un trozo de la segunda.
    expect(regla(".mon-ban-tabla.is-casos tbody td")).toMatch(/line-height:\s*1\.3;/);
    const piezas = regla(".mon-ban-aplicador-codigo,\n.mon-ban-aplicador-nombre");
    expect(piezas).toMatch(/flex:\s*none/);
    expect(piezas).toMatch(/white-space:\s*nowrap/);
  });

  it("con la tabla angosta el nombre se oculta por el contenedor, no por la ventana", () => {
    // Dentro del mismo @container: la columna se ciñe al código y el nombre se va a la línea oculta.
    expect(css).toMatch(/@container mon-ban-tabla \(max-width: \d+px\)\s*\{\s*\.mon-ban \.mon-ban-tabla\.is-casos col\.is-aplicador \{ width: 96px; \}\s*\.mon-ban-tabla\.is-casos \.mon-ban-aplicador-nombre\s*\{\s*flex-basis:\s*100%;/);
    expect(css).toMatch(/@container mon-ban-tabla \(max-width: \d+px\)\s*\{\s*\.mon-ban\.con-inspector \.mon-ban-tabla\.is-casos col\.is-aplicador \{ width: 96px; \}\s*\.mon-ban\.con-inspector \.mon-ban-tabla\.is-casos \.mon-ban-aplicador-nombre\s*\{\s*flex-basis:\s*100%;/);
    // Después de los anchos por régimen (21 %, 18 %, 16 %), para ganarles.
    expect(css.lastIndexOf("col.is-aplicador { width: 96px; }")).toBeGreaterThan(css.lastIndexOf("col.is-aplicador { width: 16%; }"));
    expect(css).not.toMatch(/@media[^{]*\{[^@]*mon-ban-aplicador/);
  });
});

// P3 (sexta ronda): el hover de la fila y la fila elegida casi no se distinguían. El hover es neutro; la elegida
// lleva el tono de Monitoreo (sólido, no el `-soft` translúcido diluido) y un filo arriba y abajo, sin franja lateral.
describe("fila elegida y hover distinguibles", () => {
  it("hover neutro, elegida con el tono del módulo y su filo", () => {
    expect(css).toMatch(/tr\.is-abrible:hover > \*\s*\{\s*background:\s*var\(--pulso-surface-\d\);/);
    const elegida = /tr\.is-abrible\.is-elegido:hover > \*\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    const mezcla = /color-mix\(in srgb, var\(--pulso-module-monitoring\) (\d+)%, var\(--pulso-surface\)\)/.exec(elegida);
    expect(mezcla).not.toBeNull();
    expect(Number(mezcla![1])).toBeGreaterThanOrEqual(10);
    expect(elegida).toMatch(/inset 0 1px 0 var\(--pulso-module-monitoring-border\)/);
    expect(elegida).toMatch(/inset 0 -1px 0 var\(--pulso-module-monitoring-border\)/);
    expect(elegida).not.toMatch(/inset \d+px 0 0/);
  });
});

// N5 (séptima ronda): "Cerrar el caso" se confundía con la acción de cerrar un caso.
describe("el botón X de la ficha", () => {
  it("se llama Cerrar la ficha, también en su title", () => {
    expect(tsx).toMatch(/className="mon-ban-cerrar" aria-label="Cerrar la ficha" title="Cerrar la ficha"/);
    expect(tsx).not.toMatch(/Cerrar el caso/);
  });
});
