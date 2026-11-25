/**
 * R20 (prueba con un estudio real, 2026-11-24): en la tarjeta de diferencias, un grupo de nombre largo ("Lima
 * Metropolitana y Lima provincias (180 casos)") tomaba tres líneas desparejas o se cortaba. El rótulo se parte en
 * líneas parejas sin cortar palabras ni recortar con puntos, en una columna que le deja dos líneas; las cifras van en
 * columnas de ancho fijo, alineadas a la derecha.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { expect, it } from "vitest";

const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "tarjeta.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const regla = (selector: string) => new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m").exec(hoja)?.[2] ?? "";

it("el rótulo del grupo se parte en líneas parejas, sin recorte ni palabras partidas", () => {
  const rot = regla(".tb-tarj-rot");
  expect(rot).toMatch(/text-wrap:\s*balance/);
  expect(rot).not.toMatch(/line-clamp|text-overflow|break-word|break-all/);
  expect(regla(".tb-tarj-rot small")).toMatch(/white-space:\s*nowrap/);
});

it("la columna del nombre le deja dos líneas a un nombre largo y las cifras tienen ancho fijo", () => {
  const cols = regla(".tb-tarj-cols,\n.tb-tarj-fila");
  expect(cols).toMatch(/grid-template-columns:\s*minmax\(8\.5em, 10em\) minmax\(2\.5em, 1fr\) 3\.7em 3\.5em 1\.3em/);
  expect(regla(".tb-tarj-valor")).toMatch(/text-align:\s*right/);
});
