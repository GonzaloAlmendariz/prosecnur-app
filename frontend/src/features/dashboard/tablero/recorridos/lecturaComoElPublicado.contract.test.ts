import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * La lectura de un recorrido en la app es la del tablero publicado (inventario a tres bandas, A2): la misma barra
 * (`envoltura/BarraDelRecorrido`, "Volver al tablero") y el mismo texto, sin "Explorar el tablero" bajo cada apartado. En
 * la barra del módulo, Recorridos lleva el control "Armar, Leer, Presentar" (T7 de la auditoría del editor): "Presentar"
 * es una posición del control, en el mismo sitio en las tres, y no un botón suelto ni un segundo botón en la barra de la
 * lectura (T8). La escena a la vista se escribe en `foco`, y de ella parte el control.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const leer = (f: string) => readFileSync(path.join(AQUI, f), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("lectura del recorrido en la app", () => {
  it("monta la barra de la envoltura sobre la lectura", () => {
    const seccion = leer("SeccionRecorridos.tsx");
    expect(seccion).toContain('from "../envoltura/BarraDelRecorrido"');
    expect(seccion).toMatch(/<BarraDelRecorrido[\s\S]*?<LecturaPorLaminas/);
  });

  it("la barra de la lectura no repite Presentar: lo tiene el control de modo (T8)", () => {
    const barra = /<BarraDelRecorrido[\s\S]*?\/>/.exec(leer("SeccionRecorridos.tsx"))?.[0] ?? "";
    expect(barra, "centinela: se encontró la barra").toContain("alVolver");
    expect(barra).not.toContain("alPresentar");
  });

  it("la lectura no ofrece Explorar el tablero bajo el texto", () => {
    const lectura = /<LecturaPorLaminas[\s\S]*?\/>/.exec(leer("SeccionRecorridos.tsx"))?.[0] ?? "";
    expect(lectura, "centinela: se encontró la lectura").toContain("recorrido={recorrido}");
    expect(lectura).not.toContain("alExplorar");
  });

  it("la barra del módulo lleva el control de modo y no un botón Presentar aparte", () => {
    const herramientas = leer("HerramientasDeRecorridos.tsx");
    expect(herramientas).toContain("<ModoDeRecorridos />");
    expect(herramientas).not.toContain("BotonPresentar");
    expect(leer("ModoDeRecorridos.tsx")).toMatch(/\["armar", "Armar"[\s\S]*\["leer", "Leer"[\s\S]*\["presentar", "Presentar"/);
  });
});
