/**
 * Reglas de `armado.css` que happy-dom no aplica y que la revisión de la vista de armado encontró rotas a 1024x600
 * (punto 7) y en el encuadre (punto 1):
 *
 * - el piso del alto de la vista no supera lo que queda a 1024x600 (unos 396 px); con 400 se pasaba 4 px del marco de
 *   la página y aparecía un tercer desplazamiento;
 * - los botones de Añadir no recortan su nombre: pasan a la fila siguiente;
 * - las fichas del plano no se colocan con posiciones absolutas (se montaban) y tienen un alto que se puede pulsar.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const hoja = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "armado.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");

function regla(selector: string): string {
  const re = new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  return re.exec(hoja)?.[2] ?? "";
}

describe("hoja de la vista de armado", () => {
  it("el piso del alto cabe a 1024x600", () => {
    const piso = Number(/height:\s*max\((\d+)px/.exec(regla(".tablero-arm"))?.[1]);
    expect(piso).toBeGreaterThan(0);
    expect(piso).toBeLessThanOrEqual(380);
  });

  it("los botones de Añadir pasan de fila en vez de recortar su nombre", () => {
    expect(regla(".tablero-arm-anadir")).toMatch(/flex-wrap:\s*wrap/);
    const boton = regla(".tablero-arm-anadir .tablero-arm-anadir-boton");
    expect(boton).not.toMatch(/overflow:\s*hidden/);
    expect(boton).toMatch(/min-width:\s*max-content/);
  });

  it("las fichas del plano van en el flujo de su fila, con 28 px de alto mínimo", () => {
    const ficha = regla(".tablero-arm-plano-bloque");
    expect(ficha).not.toMatch(/position:\s*absolute/);
    expect(ficha).toMatch(/min-height:\s*28px/);
    expect(ficha).toMatch(/min-width:\s*min-content/);
    // Se parte entre palabras dentro de la ficha (no a media palabra ni sacando la ficha de su fila).
    expect(ficha).toMatch(/white-space:\s*normal/);
    expect(regla(".tablero-arm-plano-fila")).toMatch(/flex-wrap:\s*wrap/);
  });
});
