import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Al abrir la lectura de un recorrido desde una escena (`foco`), el texto baja a esa escena, en la app como en el tablero
 * publicado (inventario a tres bandas, vuelta 2, punto 7). La app no lo hacía: la lectura abría siempre arriba.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (f: string) => readFileSync(path.join(AQUI, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("la lectura baja a la escena de la dirección", () => {
  it("el publicado lo hace (referencia)", () => {
    const visor = leer("../../../../visor-tablero/RecorridoDelVisor.tsx");
    expect(visor).toMatch(/querySelectorAll<HTMLElement>\("\.tb-lectura-rec-item"\)\[[^\]]+\][\s\S]*?scrollIntoView\?\.\(\{ block: "start" \}\)/);
  });

  it("la app busca el apartado de la escena del foco dentro de la lectura y lo lleva arriba", () => {
    const seccion = leer("SeccionRecorridos.tsx");
    expect(seccion).toMatch(/const desdeLaDireccion = Math\.max\(0, indice\);/);
    expect(seccion).toMatch(/lectura\.current\?\.querySelectorAll<HTMLElement>\("\.tb-lectura-rec-item"\)\[desdeLaDireccion\]/);
    expect(seccion).toMatch(/item\.scrollIntoView\?\.\(\{ block: "start" \}\)/);
    expect(seccion).toMatch(/<div ref=\{lectura\} className="tb-env-recorrido-abierto"/);
  });

  it("baja una vez por apertura y vuelve a bajar al cerrar la presentación", () => {
    const seccion = leer("SeccionRecorridos.tsx");
    expect(seccion).toMatch(/const lecturaAbierta = enLectura && [^;]*!presentando;/);
    expect(seccion).toMatch(/if \(!lecturaAbierta\) \{\s*bajada\.current = false;/);
  });
});
