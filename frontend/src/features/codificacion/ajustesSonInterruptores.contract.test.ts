import fs from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * Un ajuste que queda puesto es un interruptor (`components/Switch`) y la elección dentro de una lista también
 * (dictado 2026-12-25). Que ninguna vista tenga casillas lo mide `features/sinCasillas.contract.test.ts`.
 */
const leer = (rel: string) => fs.readFileSync(fileURLToPath(new URL(rel, import.meta.url)), "utf8");

const INTERRUPTORES: Array<[string, string]> = [
  ["./AgruparCategoriasCodificador.tsx", "Recoge el resto de códigos sin asignar"],
  ["./AgruparCategoriasCodificador.tsx", 'Recoge los años escritos en "Otro" que caen en su rango'],
  ["./AgruparCategoriasCodificador.tsx", 'Recoge el resto de textos escritos en "Otro"'],
];

describe("Codificación: los ajustes son interruptores", () => {
  it.each(INTERRUPTORES)('%s: "%s" es un interruptor', (archivo, rotulo) => {
    const src = leer(archivo);
    const i = Math.max(src.indexOf(`ariaLabel="${rotulo}"`), src.indexOf(`ariaLabel='${rotulo}'`));
    expect(i, `no se encontró el interruptor "${rotulo}"`).toBeGreaterThan(-1);
    expect(src.lastIndexOf("<Switch", i)).toBeGreaterThan(src.lastIndexOf("/>", i));
  });

  it('"Incluir en codificación" es un interruptor con rótulo fijo', () => {
    const src = leer("./PreguntasLanding.tsx");
    const i = src.indexOf("ariaLabel={`Incluir ${p.parent} en el flujo de codificación`}");
    expect(i).toBeGreaterThan(-1);
    expect(src.lastIndexOf("<Switch", i)).toBeGreaterThan(src.lastIndexOf("/>", i));
    expect(src).not.toContain("✓ Incluida en codificación");
  });
});
