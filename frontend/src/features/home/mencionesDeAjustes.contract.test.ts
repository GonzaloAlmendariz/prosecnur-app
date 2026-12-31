import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

import { PESTANAS_GRAFICOS } from "../graficos/pestanaGraficos";
import { NOMBRE_DE_SECCION } from "./seccionesConfiguracion";

const SRC = path.join(path.dirname(fileURLToPath(import.meta.url)), "../..");
const MOTOR = path.join(SRC, "../../api/R");

function archivos(raiz: string, extension: RegExp): string[] {
  return fs.readdirSync(raiz, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(raiz, e.name);
    if (e.isDirectory()) return archivos(ruta, extension);
    return extension.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [ruta] : [];
  });
}

const FUENTES = [...archivos(SRC, /\.tsx?$/), ...archivos(MOTOR, /\.R$/)].map((ruta) => ({
  ruta: path.relative(SRC, ruta),
  texto: fs.readFileSync(ruta, "utf8"),
}));

/** Las menciones que mandan a una sección que no existe. Se prueba con frases de antes para que la búsqueda no quede ciega. */
export function mencionesRotas(texto: string): string[] {
  const nombres = Object.values(NOMBRE_DE_SECCION);
  const rotas = [...texto.matchAll(/Configuraci[oó]n(?: global)?(?: [›→>]|,) (?:Conexiones|[IÍ]conos|Cuentas)|en Configuraci[oó]n global|en Gráficos › Identidad/g)].map((m) => m[0]);
  for (const m of texto.matchAll(/\bAjustes, (\p{Lu}\p{L}+(?: \p{Ll}+)?)/gu)) {
    if (!nombres.some((n) => m[1].startsWith(n) || n.startsWith(m[1]))) rotas.push(m[0]);
  }
  return rotas;
}

describe("los avisos que mandan a Ajustes", () => {
  it("la búsqueda encuentra las menciones que ya no existen", () => {
    expect(mencionesRotas("se agrega en Configuración › Conexiones.")).toHaveLength(1);
    expect(mencionesRotas("Sube PNGs en Configuración global → Íconos")).toHaveLength(1);
    expect(mencionesRotas("se cambia en Ajustes, Conexiones")).toHaveLength(1);
    expect(mencionesRotas("Falta conectar Kobo en Ajustes, Cuentas conectadas.")).toEqual([]);
  });

  it("cada mención de la app y del motor nombra una sección que existe", () => {
    expect(FUENTES.length).toBeGreaterThan(1000);
    const rotas = FUENTES.flatMap(({ ruta, texto }) => mencionesRotas(texto).map((m) => `${ruta}: ${m}`));
    expect(rotas).toEqual([]);
  });

  it("los íconos del cliente se nombran con la pestaña donde se suben", () => {
    const formato = PESTANAS_GRAFICOS.find((p) => p.key === "identidad")!.label;
    const menciones = FUENTES.flatMap(({ texto }) => [...texto.matchAll(/Gráficos, (\p{L}+), Íconos propios/gu)].map((m) => m[1]));
    expect(new Set(menciones)).toEqual(new Set([formato]));
  });
});
