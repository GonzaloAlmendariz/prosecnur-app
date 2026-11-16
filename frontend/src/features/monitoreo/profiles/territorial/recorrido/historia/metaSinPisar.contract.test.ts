import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **El rótulo "Meta N" no pisa ninguna casilla, en ninguna fila (QA geo 7, G7-2).**
 *
 * A 1024 x 600 la meta de la UMP 67 cae en la segunda fila de casillas. El
 * rótulo colgaba por encima de la caja de la raya (`bottom: calc(100% + 2px)`)
 * y sólo la primera fila reservaba ese espacio (`padding-top: 20px`): con
 * 6 px entre filas, "Meta 8" [268, 362, 303, 373] quedaba sobre la casilla 3
 * [280, 305, 364, 369].
 *
 * Este contrato lee `historia.css` y arma la fila que contiene la raya: las
 * casillas (64 px) y la raya se alinean abajo (`align-items: flex-end`), la
 * fila mide lo que el más alto. El rótulo tiene que empezar dentro de esa
 * fila; si empieza por encima, entra al hueco entre filas y a la fila de
 * arriba.
 */

const aqui = path.dirname(fileURLToPath(import.meta.url));
const css = readFileSync(path.join(aqui, "historia.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function regla(selector: string): Record<string, string> {
  const escapado = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const coincidencia = new RegExp(`(?:^|\\})\\s*${escapado}\\s*\\{([^}]*)\\}`).exec(css);
  if (!coincidencia) return {};
  return Object.fromEntries(coincidencia[1].split(";").flatMap((linea) => {
    const [clave, ...resto] = linea.split(":");
    return clave.trim() && resto.length ? [[clave.trim(), resto.join(":").trim()]] : [];
  }));
}

const px = (valor: string | undefined) => (valor && /^(-?\d+(\.\d+)?px|0)$/.test(valor) ? Number.parseFloat(valor) : null);

/** Alto del renglón del rótulo: su `line-height` en px o, sin él, 1.2 veces los 10 px de `--pulso-type-micro-size`. */
const ALTO_MICRO = 10;

/** Dónde empieza el rótulo respecto de la caja de la raya (negativo: por encima de la caja). */
function arribaDelRotulo(): number {
  const rotulo = regla(".mon-hist-meta b");
  const alto = px(rotulo["line-height"]) ?? ALTO_MICRO * 1.2;
  const top = px(rotulo.top);
  if (top != null) return top;
  const sobre = /^calc\(100% \+ (\d+(?:\.\d+)?)px\)$/.exec(rotulo.bottom ?? "");
  const altoDeLaRaya = px(regla(".mon-hist-meta").height) ?? 0;
  if (sobre) return -(Number.parseFloat(sobre[1]) + alto);
  const bottom = px(rotulo.bottom);
  return bottom != null ? altoDeLaRaya - bottom - alto : Number.NaN;
}

describe("historia de la UMP: el rótulo de la meta", () => {
  const casilla = px(regla(".mon-hist-casilla").height) ?? 0;
  const raya = px(regla(".mon-hist-meta").height) ?? 0;

  it("las casillas y la raya se alinean abajo en filas que se parten", () => {
    expect(regla(".mon-hist-casillas")["flex-wrap"]).toBe("wrap");
    expect(regla(".mon-hist-casillas")["align-items"]).toBe("flex-end");
    expect(casilla).toBe(64);
  });

  it("empieza dentro de la fila que contiene la raya, en cualquier fila (sin invadir el hueco ni la fila de arriba)", () => {
    const fila = Math.max(casilla, raya);
    const arribaEnLaFila = fila - raya + arribaDelRotulo();
    expect(arribaEnLaFila).toBeGreaterThanOrEqual(0);
  });

  it("queda por encima de las casillas de su fila, con aire, y la raya sigue midiendo 74 px", () => {
    const rotulo = regla(".mon-hist-meta b");
    const alto = px(rotulo["line-height"]) ?? ALTO_MICRO * 1.2;
    const linea = px(regla(".mon-hist-meta::after").height);
    expect(linea).toBe(74);
    // Las casillas empiezan `raya - casilla` px bajo el borde de arriba de la fila: el rótulo termina antes.
    expect(arribaDelRotulo() + alto).toBeLessThanOrEqual(raya - casilla - 2);
  });
});
