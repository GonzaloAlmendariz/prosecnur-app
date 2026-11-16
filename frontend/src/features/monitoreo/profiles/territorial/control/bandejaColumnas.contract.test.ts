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
