// Contrato: la duración y la curva de todo reordenamiento de Gráficos salen de movimientoArrastre.ts. Un hook o un
// `useSortable` que vuelva a escribir un `cubic-bezier` o una duración literal rompe aquí; y cada lista de dnd-kit monta
// su fantasma (DragOverlay) y deja el original como hueco atenuado.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

const GRAFICOS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const leer = (rel: string) => fs.readFileSync(path.join(GRAFICOS, rel), "utf8");
const sinComentarios = (s: string) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

function fuentes(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const ruta = path.join(dir, e.name);
    if (e.isDirectory()) return fuentes(ruta);
    return /\.tsx?$/.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [ruta] : [];
  });
}

describe("una sola fuente de duración y curva", () => {
  for (const rel of ["vistaGeneral/useFlipTarjetas.ts", "laminas/useReordenAnimado.ts"]) {
    it(`${rel} no escribe cubic-bezier ni duraciones literales`, () => {
      const f = sinComentarios(leer(rel));
      expect(f).not.toMatch(/cubic-bezier/);
      expect(f).not.toMatch(/duration:\s*\d/);
      expect(f).not.toMatch(/(?:DURACION|CURVA)\w*\s*=/);
      expect(f).toContain("arrastre/movimientoArrastre");
    });
  }

  it("todo useSortable del módulo recibe la transición compartida", () => {
    const usos = fuentes(GRAFICOS).filter((f) => /useSortable\(\{/.test(fs.readFileSync(f, "utf8")));
    expect(usos.length).toBeGreaterThanOrEqual(4);
    for (const f of usos) {
      const llamadas = fs.readFileSync(f, "utf8").match(/useSortable\(\{[^}]*\}\)/g) ?? [];
      for (const l of llamadas) expect(l, path.relative(GRAFICOS, f)).toContain("transition: TRANSICION_ORDENABLE");
    }
  });
});

describe("cada lista de dnd-kit monta su fantasma y deja un hueco atenuado", () => {
  const listas: Array<[string, string, string]> = [
    ["laminas/EstructuraInforme.tsx", "laminas/ordenLaminas.css", ".pulso-f6-fila-ordenable.is-arrastrando > .pulso-f6-lamina"],
    ["laminas/TiraMiniaturas.tsx", "laminas/ordenLaminas.css", ".pulso-f6-tira-item.is-arrastrando > .pulso-f6-miniatura"],
    ["laminas/mazoResumen/ListaTarjetasMazo.tsx", "laminas/mazoResumen/mazoResumen.css", ".pulso-f6-mazo-tarjetas > li.is-arrastrando .pulso-f6-mazo-tarjeta.pulso-panel"],
  ];
  for (const [tsx, css, selector] of listas) {
    it(`${tsx}: <FantasmaArrastre> con useFantasma y hueco en ${selector}`, () => {
      const f = leer(tsx);
      expect(f).toContain("<FantasmaArrastre");
      expect(f).toContain("useFantasma()");
      expect(f).toContain("dropAnimation={fantasma.dropAnimation}");
      const reglas = [...sinComentarios(leer(css)).matchAll(/([^{}]+)\{([^}]*)\}/g)];
      const regla = reglas.find(([, selectores]) => selectores.split(",").some((x) => x.trim() === selector));
      expect(regla, `regla de hueco de ${selector}`).toBeDefined();
      expect(regla![2]).toMatch(/opacity:\s*0\.\d+/);
    });
  }

  it("el fantasma usa DragOverlay en un portal y se apaga con movimiento reducido", () => {
    const f = leer("arrastre/FantasmaArrastre.tsx");
    expect(f).toContain("<DragOverlay");
    expect(f).toContain("createPortal(");
    const css = leer("arrastre/fantasmaArrastre.css");
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*transition: none/);
    expect(css).not.toMatch(/transition:[^;]*(?:box-shadow|width|height|top|left)/);
  });
});

// QA del 19/11: con movimiento reducido, al desplegar un nodo de la Estructura los hijos seguían entrando con fundido
// (la transición y el @starting-style no se anulaban; solo la salida).
describe("Estructura con movimiento reducido", () => {
  it("los hijos de un nodo no entran ni salen con animación", () => {
    const css = sinComentarios(leer("laminas/estructuraInforme.css"));
    const reducido = css.slice(css.indexOf("@media (prefers-reduced-motion: reduce)"));
    expect(reducido).toMatch(/\.pulso-f6-nodo-hijos\s*\{\s*transition:\s*none;/);
    expect(reducido).toMatch(/\.pulso-f6-nodo-hijos\[data-saliendo\]\s*\{\s*animation:\s*none;/);
  });
});
