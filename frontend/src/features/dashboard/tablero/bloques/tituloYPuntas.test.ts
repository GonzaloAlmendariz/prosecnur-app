/**
 * Dos ajustes de aspecto que pidió Gonzalo el 2026-11-27 sobre sus referencias de tableros, y que happy-dom no aplica:
 *
 * - el título de la tarjeta sube de 14 a 16 px en semibold, en la página y en el lienzo; el destacado sigue un paso arriba;
 * - la punta del dato de cada barra va redondeada. El relleno se dibuja con `scaleX`, que aplastaba el radio horizontal
 *   (una barra al 30 % dejaba 1 px de curva): el radio horizontal se divide por la misma escala. El grosor no cambia.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (ruta: string) => readFileSync(path.join(aqui, ruta), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tokens = leer("../../../../app/tokens-datos.css");
const estilos = leer("estilos.css");
const bloques = leer("bloques.css");
const animacion = leer("animacion/animacion.css");

/** Cuerpo de la primera regla cuyo selector termina en `selector`. */
function regla(hoja: string, selector: string): string {
  const i = hoja.indexOf(`${selector} {`);
  expect(i, selector).toBeGreaterThanOrEqual(0);
  return hoja.slice(i, hoja.indexOf("}", i));
}

describe("título de tarjeta y punta de barra", () => {
  it("el título del bloque mide 16 px en semibold y el destacado, 18", () => {
    expect(tokens).toMatch(/--pulso-tablero-letra-bloque:\s*16px;/);
    expect(tokens).toMatch(/--pulso-tablero-letra-seccion:\s*18px;/);
    const titulo = regla(bloques, ".tb-bloque-titulo");
    expect(titulo).toContain("font-size: var(--pulso-tablero-letra-bloque)");
    expect(titulo).toContain("font-weight: var(--pulso-weight-semibold)");
    expect(regla(estilos, '.tb-bloque[data-estilo="destacado"] .tb-bloque-titulo')).toContain("var(--pulso-tablero-letra-seccion)");
  });

  it("la punta del dato se redondea sin que el scaleX la aplaste, y el grosor sigue en 16 a 20 px", () => {
    const relleno = regla(animacion, ".tb-barra-relleno.tb-relleno-animado");
    expect(relleno).toContain("transform: scaleX(var(--tb-relleno, 0))");
    // Radio horizontal dividido por la escala; el vertical, el radio tal cual. La base (izquierda) queda recta.
    expect(relleno).toMatch(/border-radius:\s*0 calc\(var\(--tb-barra-radio, 4px\) \/ max\(var\(--tb-relleno, 1\), 0\.001\)\) calc\(var\(--tb-barra-radio, 4px\) \/ max\(var\(--tb-relleno, 1\), 0\.001\)\) 0 \/ 0 var\(--tb-barra-radio, 4px\) var\(--tb-barra-radio, 4px\) 0;/);
    expect(bloques).toMatch(/--tb-barra-grosor-min:\s*16px;/);
    expect(bloques).toMatch(/--tb-barra-grosor-max:\s*20px;/);
  });
});
