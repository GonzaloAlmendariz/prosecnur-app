// La norma de la casa escribe "solo" sin tilde. Se corrigió dos veces a mano ("Sólo para la base", "Sólo mira la propia
// respuesta"); este contrato lo frena en las pestañas de reglas y en el motor que las lee. Los tests y las fixtures con
// texto de formularios reales quedan fuera: citan lo que hay, no lo que escribe el editor.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const RAICES = [join(__dirname), join(__dirname, "..", "reglas")];
const CONGELADOS = new Set([join(__dirname, "..", "reglas", "piezas.ts")]);

function archivos(dir: string): string[] {
  return readdirSync(dir).flatMap((n) => {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) return archivos(p);
    return /\.(tsx?|css)$/.test(n) && !/\.test\.tsx?$|fixture/.test(n) && !CONGELADOS.has(p) ? [p] : [];
  });
}

test('ningún archivo de las pestañas de reglas escribe "sólo" con tilde', () => {
  const con = RAICES.flatMap(archivos).filter((p) => /\b[Ss]ólo\b/.test(readFileSync(p, "utf8")));
  expect(con).toEqual([]);
});
