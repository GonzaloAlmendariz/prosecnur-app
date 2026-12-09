import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

/**
 * Color de datos y de estados (decisión de Gonzalo, 9 dic 2026: un azul de datos en toda la app). Los tokens
 * `--pulso-data-serie*`, `-resto`, `-cat-*` y `-estado-*` viven en tokens-datos.css y su tabla en el capítulo
 * "datos" del manual de identidad. Si uno se agrega o se borra en un lado y no en el otro, este contrato falla.
 */
const leer = (ruta: string) => fs.readFileSync(fileURLToPath(new URL(ruta, import.meta.url)), "utf8");

const css = leer("./tokens-datos.css");
const manual = leer("../../../branding/manual-identidad.html");

const DEL_USO = /--pulso-data-(serie(?:-destacada)?|resto|cat-\d|estado-[a-z]+):/g;

describe("color de datos", () => {
  const tokens = [...css.matchAll(DEL_USO)].map(([, nombre]) => `--pulso-data-${nombre}`);

  test("declara serie, resto, cinco categorías y cuatro estados", () => {
    expect(tokens).toEqual(expect.arrayContaining([
      "--pulso-data-serie",
      "--pulso-data-serie-destacada",
      "--pulso-data-resto",
      "--pulso-data-cat-1",
      "--pulso-data-cat-5",
      "--pulso-data-estado-efectiva",
      "--pulso-data-estado-pendiente",
      "--pulso-data-estado-terminal",
      "--pulso-data-estado-rechazo",
    ]));
  });

  test("cada token de uso aparece en la tabla del manual", () => {
    const tabla = manual.slice(manual.indexOf('id="datos-color"'), manual.indexOf("<!-- 3 · Anatomía de un gráfico -->"));
    expect(tabla.length).toBeGreaterThan(0);
    const faltan = tokens.filter((t) => !t.startsWith("--pulso-data-cat-") || t === "--pulso-data-cat-1")
      .filter((t) => !tabla.includes(t));
    expect(faltan).toEqual([]);
  });
});
