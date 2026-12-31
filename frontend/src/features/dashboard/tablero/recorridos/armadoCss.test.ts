/**
 * Reglas de `armado.css` que happy-dom no aplica y que la revisión de la vista de armado encontró rotas a 1024x600
 * (punto 7) y en el encuadre (punto 1):
 *
 * - el piso del alto de la vista no supera lo que queda a 1024x600 (unos 396 px); con 400 se pasaba 4 px del marco de
 *   la página y aparecía un tercer desplazamiento;
 * - los botones de Añadir no recortan su nombre: pasan a la fila siguiente;
 * - las fichas de Composición alinean su miniatura y su nombre al mismo borde (la regla global de botón los centra);
 * - el pie del escenario y el del guion miden lo mismo: comparten su filete;
 * - la barra "Explorando" se centra sin `transform`, que su entrada anima (entraba en diagonal);
 * - los bloques de la página van en filas a lo ancho, con un alto que se puede pulsar.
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

  it("cada bloque de la página ocupa su fila a lo ancho y su nombre, que conmuta el interruptor, la llena", () => {
    expect(regla(".tablero-arm-plano-bloque")).not.toMatch(/position:\s*absolute/);
    expect(regla(".tablero-arm-plano-interruptor")).toMatch(/flex:\s*1 1 auto/);
    const nombre = regla(".tablero-arm-plano-interruptor .pulso-switch-field-label");
    expect(nombre).toMatch(/display:\s*block/);
    expect(nombre).toMatch(/padding:\s*9px 0/);
  });

  it("las fichas de Composición estiran su contenido al mismo borde", () => {
    expect(regla(".tablero-arm-opcion")).toMatch(/align-items:\s*stretch/);
  });

  it("el escenario cabe en su zona y su pie comparte alto con el del guion", () => {
    expect(regla(".tablero-arm-escenario-caja")).toMatch(/--arm-escenario:\s*min\(100cqw, calc\(100cqh \* 16 \/ 9\)\)/);
    expect(regla(".tablero-arm-escenario-marco")).toMatch(/width:\s*var\(--arm-escenario\)/);
    for (const pie of [".tablero-arm-escenario-pie", ".tablero-arm-guion-pie"]) expect(regla(pie)).toMatch(/height:\s*var\(--arm-barra-pie\)/);
  });

  it("la barra Explorando va en el flujo, fuera del contenido: no flota sobre la página (K9)", () => {
    const barra = regla(".tablero-rec-explorando", leer("recorridos.css"));
    expect(barra, "centinela: se encontró la regla").toMatch(/display:\s*flex/);
    expect(barra).not.toMatch(/position:\s*(fixed|absolute|sticky)/);
    expect(barra).not.toMatch(/z-index/);
  });
});
