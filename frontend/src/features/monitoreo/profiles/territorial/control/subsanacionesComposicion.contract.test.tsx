// W9 (QA en ACNURCG, 16/11): a 1710x1107 las columnas de déficit (2 tarjetas) y de paquetes (1) iban a toda la
// altura casi vacías y el historial (5104 px) se leía en una ventana de 211 px (`mon-sub-historial`). La pestaña mide
// lo que trae y desplaza entera con el área de trabajo; arriba van las columnas y debajo, a todo el ancho, las
// aplicadas con su historial. Ninguna lista desplaza por su lado.
//
// Lectura textual del CSS (happy-dom no maqueta la rejilla) y render del esqueleto, que tiene la forma de la vista.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { EsqueletoDeSubsanaciones } from "./SubsanacionesTab";

const aqui = path.dirname(fileURLToPath(import.meta.url));
const css = fs.readFileSync(path.join(aqui, "subsanaciones.css"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
const tsx = fs.readFileSync(path.join(aqui, "SubsanacionesTab.tsx"), "utf8");

function regla(selector: string): string {
  const escapado = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return [...css.matchAll(new RegExp(`(?:^|\\n)${escapado}\\s*\\{([^}]*)\\}`, "g"))].map((m) => m[1]).join("\n");
}

describe("Control › Subsanaciones sin columnas medio vacías ni historial encerrado (W9)", () => {
  it("la pestaña mide lo que trae: un solo dueño de scroll, el área de trabajo", () => {
    const pestana = regla(".mon-sub");
    expect(pestana).not.toMatch(/height:\s*100%/);
    expect(pestana).toMatch(/height:\s*auto;/);
    // Ninguna lista ni tarjeta desplaza por su lado ni tiene tope de alto.
    expect(css).not.toMatch(/overflow(-[xy])?:\s*(auto|scroll)/);
    expect(css).not.toMatch(/max-height/);
    expect(css).not.toMatch(/height:\s*clamp\(/);
  });

  it("las aplicadas van a todo el ancho, fuera de la columna del mapa", () => {
    expect(regla(".mon-sub > .mon-sub-aplicadas")).toMatch(/grid-column:\s*1 \/ -1;/);
    const html = renderToStaticMarkup(<EsqueletoDeSubsanaciones />);
    // La columna del mapa cierra antes de que abra la tarjeta de las aplicadas, hija directa de la pestaña.
    expect(html).toMatch(/class="mon-sub-derecha"><section[^>]*mon-sub-movimientos[\s\S]*<\/section><\/div><section[^>]*mon-sub-aplicadas[\s\S]*<\/section><\/section>$/);
    expect(tsx).toMatch(/<div className="mon-sub-derecha" data-qa-geometry-member="mapa">/);
    expect(tsx).toMatch(/className="mon-sub-panel mon-sub-aplicadas"\s*data-qa-geometry-member="aplicadas"/);
  });

  it("el historial va en renglones con columnas fijas, aunque una entrada no traiga nota", () => {
    expect(regla(".mon-sub-historial li")).toMatch(/grid-template-columns:\s*12ch minmax\(0, 1\.4fr\) minmax\(0, 1fr\) auto;/);
    expect(css).toMatch(/\.mon-sub-historial li > em \{ grid-column: 3; \}/);
  });
});
