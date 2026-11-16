// M11 y M14 (16/11): lectura textual del markup y la hoja; happy-dom no maqueta.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const leer = (archivo: string) => fs.readFileSync(path.join(aqui, archivo), "utf8");
const css = leer("insumos.css").replace(/\/\*[\s\S]*?\*\//g, "");

describe("Historial: Otras acciones registradas", () => {
  it("la fecha no se parte y tiene ancho fijo", () => {
    expect(leer("HistorialTab.tsx")).toMatch(/<small className="mon-ins-fecha">\{accion\.cuando\}<\/small>/);
    const regla = /\.mon-ins-lista \.mon-ins-fecha\s*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(regla).toMatch(/white-space:\s*nowrap/);
    expect(regla).toMatch(/flex:\s*0 0 auto/);
    expect(regla).toMatch(/width:\s*[\d.]+ch/);
  });
});

describe("Padrón: la píldora solo para la excepción", () => {
  it("la celda de estado pasa por estadoDeExcepcion y no pinta Con casos", () => {
    const tsx = leer("PadronTab.tsx");
    expect(tsx).toMatch(/estadoDeExcepcion\(fila\.estado\)/);
    expect(tsx).not.toMatch(/fila\.estado === "con-casos" \? "success"/);
  });
});
