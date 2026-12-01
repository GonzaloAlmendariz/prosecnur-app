// Los doce colores de proyecto se declaran en tres lugares: la lista de claves del backend
// (api/R/proyecto_color.R), la del frontend (coloresDeProyecto.ts) y los tokens de tokens-proyecto.css y boot.css. Este
// contrato falla si divergen: una clave sin token dejaría el isotipo sin fondo.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

import { COLORES_DE_PROYECTO, colorDeProyecto, fondoDeProyecto } from "./coloresDeProyecto";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(aqui, "../../..");

function clavesDelBackend(): string[] {
  const r = fs.readFileSync(path.join(raiz, "api/R/proyecto_color.R"), "utf8");
  const bloque = r.match(/PROYECTO_COLORES <- c\(([\s\S]*?)\)/);
  if (!bloque) throw new Error("No encontré PROYECTO_COLORES en proyecto_color.R");
  return [...bloque[1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]);
}

function tokens(archivo: string): Set<string> {
  const css = fs.readFileSync(path.join(aqui, "../app", archivo), "utf8");
  return new Set([...css.matchAll(/--pulso-proyecto-([a-z]+)\s*:/g)].map((m) => m[1]));
}

describe("colores de proyecto", () => {
  test("frontend y backend declaran las mismas doce claves, en el mismo orden", () => {
    expect(COLORES_DE_PROYECTO.map((c) => c.clave)).toEqual(clavesDelBackend());
    expect(COLORES_DE_PROYECTO).toHaveLength(12);
  });

  test("cada clave tiene su token en tokens-proyecto.css y en boot.css", () => {
    for (const archivo of ["tokens-proyecto.css", "boot.css"]) {
      const declarados = tokens(archivo);
      for (const { clave } of COLORES_DE_PROYECTO) expect(declarados.has(clave), `${clave} en ${archivo}`).toBe(true);
    }
  });

  test("una clave desconocida o vacía vuelve al color de la marca", () => {
    expect(colorDeProyecto("fucsia")).toBe("marino");
    expect(colorDeProyecto(undefined)).toBe("marino");
    expect(colorDeProyecto(" Burdeos ")).toBe("burdeos");
    expect(fondoDeProyecto(null)).toBe("var(--pulso-proyecto-marino)");
  });
});
