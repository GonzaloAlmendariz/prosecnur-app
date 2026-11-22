import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Diseño abre en el lienzo: no hay pantalla de plantillas** (decisión del 22 nov 2026).
 *
 * El analista arma su tablero con la biblioteca; la pantalla "Empezar el tablero", sus tarjetas de plantilla
 * y "Armar automáticamente" se retiraron. Este contrato impide que vuelvan por la puerta de atrás: ni los
 * archivos, ni un import, ni una acción del store que arme el documento desde una plantilla. El cliente de la
 * API (`apiTableroPlantilla`) sigue existiendo porque el QA lo usa para sembrar proyectos; la app no lo llama.
 */

const TABLERO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const RETIRADOS = [
  "editor/Empezar.tsx",
  "editor/MiniaturaDePlantilla.tsx",
  "editor/plantillasDeEmpezar.ts",
  "editor/useArmadosDePlantillas.ts",
  "editor/contenidoDelTablero.ts",
] as const;

const VETADO = /\b(?:Empezar|plantillasDeEmpezar|useArmadosDePlantillas|usePlantillasDelMotor|MiniaturaDePlantilla|crearDesdePlantilla|crearArmadoAutomatico|apiTableroPlantillas?)\b/;

function fuentes(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return fuentes(completo);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [completo] : [];
  });
}

/** Líneas de código (sin comentarios) que nombran algo retirado. */
export function mencionesVetadas(fuente: string): string[] {
  const sin = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  return sin.split("\n").filter((l) => VETADO.test(l)).map((l) => l.trim());
}

describe("Diseño sin plantillas", () => {
  it("el detector reconoce lo que prohíbe (no es un guard que no guarda)", () => {
    expect(mencionesVetadas('import { Empezar } from "./editor/Empezar";')).toHaveLength(1);
    expect(mencionesVetadas("await tablero.crearDesdePlantilla(clave);")).toHaveLength(1);
    expect(mencionesVetadas("// Empezar ya no existe\nconst empezarDeNuevo = 1;")).toEqual([]);
  });

  it("los archivos de la pantalla de plantillas no existen", () => {
    expect(RETIRADOS.filter((f) => existsSync(path.join(TABLERO, f)))).toEqual([]);
  });

  it("ningún archivo del tablero los importa ni arma el documento desde una plantilla", () => {
    const archivos = fuentes(TABLERO);
    expect(archivos.length).toBeGreaterThan(100);
    const hallados = archivos.flatMap((f) => mencionesVetadas(readFileSync(f, "utf8")).map((l) => `${path.relative(TABLERO, f)}: ${l}`));
    expect(hallados).toEqual([]);
  });

  it("un tablero sin páginas recibe la primera al entrar a Diseño", () => {
    const modulo = readFileSync(path.join(TABLERO, "TableroModulo.tsx"), "utf8");
    expect(modulo).toContain("crearPrimeraPagina()");
    expect(modulo).toMatch(/documento\.paginas\.length === 0/);
  });
});
