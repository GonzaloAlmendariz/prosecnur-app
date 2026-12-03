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

// P11 y P12 del loop (19/11): paneles emergentes y avisos de Gráficos que aparecían en seco.
describe("paneles y avisos de Gráficos que aparecen por una acción", () => {
  it("el menú de reportes del conjunto y el panel de elegir cifra entran con fundido", () => {
    const menu = sinComentarios(leer("multibaseReportMenu.css"));
    expect(menu).toMatch(/@starting-style\s*\{\s*\.pulso-multibase-reports > \.pulso-multibase-reports-popover\s*\{\s*opacity:\s*0;/);
    const cifra = sinComentarios(leer("laminas/cierreHallazgos/cierreHallazgos.css"));
    expect(cifra).toMatch(/@starting-style\s*\{\s*\.pulso-f6-elegir-cifra-panel\s*\{\s*opacity:\s*0;/);
  });

  it.each([
    ["laminas/selectores/AvisoCambio.tsx", /className="pulso-f6-aviso-cambio" id=\{id\}[^>]*data-entra="sube"/],
    ["laminas/selectores/DetalleTipoGrafico.tsx", /className="pulso-f6-aviso-cambio" role="status" data-entra="sube"/],
    ["estilo/BandaCambiosFormato.tsx", /className="pulso-f6-lv-banda" role="status" data-entra="sube"/],
  ])("%s lleva data-entra en su aviso", (archivo, patron) => {
    expect(leer(archivo)).toMatch(patron);
  });
});

// P13 del loop (19/11): la réplica de la fila en el fantasma de la Estructura usaba `pulso-f6-lamina-fantasma`, la
// clase del marco 16:9 del informe vacío (Láminas y la página vacía de Word). Sus reglas de fila (52 px de alto, cinco
// columnas) aplastaban ese marco y el título del vacío caía en una columna de una letra.
describe("la réplica de la fila no comparte clase con el marco del informe vacío", () => {
  it("la Estructura no define reglas para pulso-f6-lamina-fantasma", () => {
    expect(sinComentarios(leer("laminas/estructuraInforme.css"))).not.toMatch(/\.pulso-f6-lamina-fantasma(?![-\w])/);
    expect(leer("laminas/FilaLaminaContenido.tsx")).toMatch(/className=\{`pulso-f6-lamina-replica /);
  });
});

// P16 del loop (19/11): la barra flotante de selección de la Vista general tapaba destinos mientras se arrastraba.
describe("la barra de selección de la Vista general se aparta durante el arrastre", () => {
  it("con el cuerpo en is-arrastrando la barra se funde y no recibe el puntero", () => {
    const css = sinComentarios(leer("vistaGeneral/vistaGeneral.css"));
    expect(css).toMatch(/\.pulso-f6-vg:has\(\.pulso-f6-vg-cuerpo\.is-arrastrando\) \.pulso-f6-vg-selbar \{\s*opacity: 0;\s*pointer-events: none;/);
    expect(css).toMatch(/\.pulso-f6-vg-selbar \{\s*transition: opacity var\(--motion-dur-fast\)/);
  });
});
