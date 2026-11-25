import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * La lectura de un recorrido en la app es la del tablero publicado (inventario a tres bandas, A2): la misma barra
 * (`envoltura/BarraDelRecorrido`, "Volver al tablero" y "Presentar" en el mismo sitio) y el mismo texto, sin "Explorar el
 * tablero" bajo cada apartado. En la lectura, "Presentar" sale de la barra del módulo para no estar dos veces.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (f: string) => readFileSync(path.join(AQUI, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("lectura del recorrido en la app", () => {
  it("monta la barra de la envoltura sobre la lectura", () => {
    const seccion = leer("SeccionRecorridos.tsx");
    expect(seccion).toContain('from "../envoltura/BarraDelRecorrido"');
    expect(seccion).toMatch(/<BarraDelRecorrido[\s\S]*?<LecturaPorLaminas/);
  });

  it("la lectura no ofrece Explorar el tablero bajo el texto", () => {
    const lectura = /<LecturaPorLaminas[\s\S]*?\/>/.exec(leer("SeccionRecorridos.tsx"))?.[0] ?? "";
    expect(lectura, "centinela: se encontró la lectura").toContain("recorrido={recorrido}");
    expect(lectura).not.toContain("alExplorar");
  });

  it("la barra del módulo no repite Presentar en la lectura", () => {
    expect(leer("HerramientasDeRecorridos.tsx")).toMatch(/vistaPrevia && conLaminas \? null : <BotonPresentar \/>/);
  });
});
