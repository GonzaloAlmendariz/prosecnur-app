/**
 * Reglas de `armado.css` que happy-dom no aplica y que la revisión de la vista de armado encontró rotas a 1024x600
 * (punto 7) y en el encuadre (punto 1):
 *
 * - el piso del alto de la vista no supera lo que queda a 1024x600 (unos 396 px); con 400 se pasaba 4 px del marco de
 *   la página y aparecía un tercer desplazamiento;
 * - los botones de Añadir no recortan su nombre: pasan a la fila siguiente;
 * - las fichas de Composición alinean su miniatura y su nombre al mismo borde (la regla global de botón los centra);
 * - el pie va dentro de la zona del escenario, pegado a él, y no en el fondo de la ventana;
 * - la barra "Explorando" se centra sin `transform`, que su entrada anima (entraba en diagonal);
 * - las fichas del plano no se colocan con posiciones absolutas (se montaban) y tienen un alto que se puede pulsar.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const leer = (nombre: string) => readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), nombre), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const hoja = leer("armado.css");

function regla(selector: string, hojaDe = hoja): string {
  const re = new RegExp(`(^|\\})\\s*${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "m");
  return re.exec(hojaDe)?.[2] ?? "";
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

  it("las fichas del plano van en el flujo de su fila, con 32 px de alto mínimo", () => {
    const ficha = regla(".tablero-arm-plano-bloque");
    expect(ficha).not.toMatch(/position:\s*absolute/);
    expect(ficha).toMatch(/min-height:\s*32px/);
    expect(ficha).toMatch(/min-width:\s*min-content/);
    // Se parte entre palabras dentro de la ficha (no a media palabra ni sacando la ficha de su fila).
    expect(ficha).toMatch(/white-space:\s*normal/);
    expect(regla(".tablero-arm-plano-fila")).toMatch(/flex-wrap:\s*wrap/);
  });

  it("las fichas de Composición estiran su contenido al mismo borde", () => {
    expect(regla(".tablero-arm-opcion")).toMatch(/align-items:\s*stretch/);
  });

  it("el escenario deja sitio a su pie y los dos miden lo mismo de ancho", () => {
    expect(regla(".tablero-arm-escenario-caja")).toMatch(/--arm-escenario:\s*min\(100cqw, calc\(\(100cqh - var\(--arm-pie\)\)/);
    expect(regla(".tablero-arm-escenario-marco")).toMatch(/width:\s*var\(--arm-escenario\)/);
    expect(regla(".tablero-arm-escenario-pie")).toMatch(/width:\s*var\(--arm-escenario\)/);
  });

  it("la barra Explorando va en el flujo, fuera del contenido: no flota sobre la página (K9)", () => {
    const barra = regla(".tablero-rec-explorando", leer("recorridos.css"));
    expect(barra, "centinela: se encontró la regla").toMatch(/display:\s*flex/);
    expect(barra).not.toMatch(/position:\s*(fixed|absolute|sticky)/);
    expect(barra).not.toMatch(/z-index/);
  });
});
