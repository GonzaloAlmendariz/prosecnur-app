import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";

/**
 * **Una sola envoltura del tablero** (pedido de Gonzalo del 2026-11-24: "se supone que son exactamente iguales").
 *
 * La cabecera, las pestañas de página, la entrada a los recorridos, la franja de los filtros y la barra de la lectura
 * de un recorrido son las mismas en la Vista previa de la app y en el tablero publicado: componentes de
 * `tablero/envoltura/` con su única hoja, `envoltura.css`. El tablero publicado (`src/visor-tablero/`) se separó una
 * vez porque las escribió por su cuenta; este contrato falla si vuelve a hacerlo:
 *
 * 1. una hoja del visor (o el `<style>` de su `index.html`) con reglas de cabecera, pestañas, logos, casos,
 *    recorridos o barra de la lectura;
 * 2. un componente del visor que dibuje su propia lista de pestañas (`role="tablist"`), un `<header>` o un botón
 *    "Volver al tablero" o "Presentar" fuera de la envoltura;
 * 3. que el visor o la Vista previa de la app dejen de montar la envoltura.
 */

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const TABLERO = path.resolve(AQUI, "..");
const SRC = path.resolve(TABLERO, "../../..");
const VISOR = path.join(SRC, "visor-tablero");

/** Piezas de la envoltura por la forma de su selector. */
const SELECTOR_DE_ENVOLTURA = /(cabecera|pestan|logos?\b|casos|recorrido|titulo|subtitulo|filtros)/i;

function archivos(dir: string, re: RegExp): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const completo = path.join(dir, e.name);
    if (e.isDirectory()) return archivos(completo, re);
    return re.test(e.name) && !/\.test\.tsx?$/.test(e.name) ? [completo] : [];
  });
}

/** Selectores de una hoja (sin comentarios ni el contenido de las reglas). */
export function selectoresDe(css: string): string[] {
  const sin = css.replace(/\/\*[\s\S]*?\*\//g, "");
  return [...sin.matchAll(/([^{}]+)\{/g)].map((m) => m[1].trim()).filter((s) => s && !s.startsWith("@"));
}

/** Selectores de envoltura declarados en una hoja que no es la compartida. */
export function reglasDeEnvoltura(css: string): string[] {
  return selectoresDe(css).filter((s) => SELECTOR_DE_ENVOLTURA.test(s));
}

/** Lo que un componente del visor dibuja por su cuenta y es de la envoltura. */
export function envolturaPropia(fuente: string): string[] {
  const sin = fuente.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const hallazgos: string[] = [];
  if (/role=["']tablist["']/.test(sin)) hallazgos.push('role="tablist"');
  if (/<header\b/.test(sin)) hallazgos.push("<header>");
  if (/>\s*Volver al tablero\s*</.test(sin)) hallazgos.push("Volver al tablero");
  if (/>\s*Presentar\s*</.test(sin)) hallazgos.push("Presentar");
  return hallazgos;
}

const rel = (f: string) => path.relative(SRC, f).split(path.sep).join("/");

describe("envoltura única del tablero", () => {
  it("el detector se pone rojo con una envoltura propia (no es un guard que no guarda)", () => {
    expect(reglasDeEnvoltura(".visor-cabecera h1 { font-size: 28px; } .visor { padding: 0; }")).toEqual([".visor-cabecera h1"]);
    expect(reglasDeEnvoltura(".visor-pestana.is-activa { color: red; }")).toEqual([".visor-pestana.is-activa"]);
    expect(reglasDeEnvoltura("/* .visor-casos */ .visor-aviso { margin: 0; }")).toEqual([]);
    expect(envolturaPropia('<div role="tablist">')).toEqual(['role="tablist"']);
    expect(envolturaPropia("<header className=\"x\">")).toEqual(["<header>"]);
    expect(envolturaPropia("<button>\n  Volver al tablero\n</button>")).toEqual(["Volver al tablero"]);
    expect(envolturaPropia("// <header> en un comentario\nconst a = 1;")).toEqual([]);
  });

  it("ninguna hoja del visor ni su index.html declara la envoltura", () => {
    const hojas = archivos(VISOR, /\.css$/).map((f) => [rel(f), readFileSync(f, "utf8")] as const);
    // Centinela: el barrido encuentra la hoja del visor (un filtro que deja de casar no pasa en verde).
    expect(hojas.length).toBeGreaterThan(0);
    const html = readFileSync(path.join(VISOR, "index.html"), "utf8");
    const estilosDelHtml = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
    const hallazgos = [...hojas, ["visor-tablero/index.html", estilosDelHtml] as const].flatMap(([nombre, css]) =>
      reglasDeEnvoltura(css).map((s) => `${nombre}: ${s}`),
    );
    expect(hallazgos, "Esas reglas van en tablero/envoltura/envoltura.css, la hoja que comparte con la Vista previa.").toEqual([]);
  });

  it("ningún componente del visor dibuja su propia cabecera, pestañas o barra de la lectura", () => {
    const componentes = archivos(VISOR, /\.tsx$/);
    expect(componentes.length, "centinela: el barrido ve los componentes del visor").toBeGreaterThan(2);
    const hallazgos = componentes.flatMap((f) => envolturaPropia(readFileSync(f, "utf8")).map((h) => `${rel(f)}: ${h}`));
    expect(hallazgos, "Usa los componentes de tablero/envoltura/.").toEqual([]);
  });

  it("el visor y la Vista previa de la app montan la misma envoltura", () => {
    const visor = readFileSync(path.join(VISOR, "VisorApp.tsx"), "utf8");
    for (const pieza of ["CabeceraDelTablero", "PestanasDelTablero", "EntradaDeRecorridos", "AccionesDelTablero"]) {
      expect(visor, `VisorApp.tsx usa ${pieza}`).toContain(`envoltura/${pieza}`);
    }
    expect(readFileSync(path.join(VISOR, "RecorridoDelVisor.tsx"), "utf8")).toContain("envoltura/BarraDelRecorrido");
    const app = readFileSync(path.join(TABLERO, "TableroModulo.tsx"), "utf8");
    expect(app, "TableroModulo.tsx usa CabeceraDelTablero").toContain("envoltura/CabeceraDelTablero");
    // El dashboard no lleva a los recorridos (dos entregables, 2026-12-18): la Vista previa no monta su entrada. El
    // visor la conserva para los paquetes publicados antes, que todavía traen recorridos.
    expect(app, "TableroModulo.tsx no monta EntradaDeRecorridos").not.toContain("envoltura/EntradaDeRecorridos");
    expect(readFileSync(path.join(TABLERO, "lector", "AccionesEnLaApp.tsx"), "utf8")).toContain("envoltura/AccionesDelTablero");
    expect(readFileSync(path.join(TABLERO, "editor", "PestanasDePagina.tsx"), "utf8")).toContain("envoltura/PestanasDelTablero");
  });

  it("la hoja de la envoltura es una sola y vive en tablero/envoltura/", () => {
    const hojas = archivos(path.join(TABLERO, "envoltura"), /\.css$/).map(rel);
    expect(hojas).toEqual(["features/dashboard/tablero/envoltura/envoltura.css"]);
  });
});
