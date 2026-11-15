/**
 * Checklist datos aulas 2026-11-15, ítem 1 (Explorador):
 * - los controles van en UNA barra: base a explorar, unidad y filtro juntos, y
 *   el resumen de la lectura como texto secundario dentro de ella;
 * - en una pantalla con alto suficiente, la lectura y "Columnas de la base"
 *   ocupan el alto útil de la pestaña y cada una es dueña de su scroll (patrón
 *   workbench); en una pantalla baja degradan al scroll de la pestaña.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import type { CalcMuestraAulasState } from "../../../../../api/client";
import { ExploradorBasesTab } from "../ExploradorBasesTab";

const conMarco = {
  frame: {
    aula_frame: [
      { classroom_id: "CH-1", faculty: "Ciencias", modality: "Presencial", eligible_students: 30 },
      { classroom_id: "CH-2", faculty: "Letras", modality: "Virtual", eligible_students: 12 },
      { classroom_id: "CH-3", faculty: "Ciencias", modality: "Presencial", eligible_students: 22 },
    ],
  },
} as unknown as CalcMuestraAulasState;

const css = readFileSync(resolve(__dirname, "../exploradorBases.css"), "utf8");

/** Cuerpo de las reglas de `selector` dentro del bloque `@media` que empieza con `cabecera`. */
function reglaEnMedia(cabecera: string, selector: string): string {
  const inicio = css.indexOf(cabecera);
  if (inicio < 0) return "";
  let nivel = 0;
  let fin = css.indexOf("{", inicio);
  for (let i = fin; i < css.length; i++) {
    if (css[i] === "{") nivel++;
    if (css[i] === "}") nivel--;
    if (nivel === 0) { fin = i; break; }
  }
  const bloque = css.slice(inicio, fin);
  const re = new RegExp(`${selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*\\{([^}]*)\\}`, "g");
  return [...bloque.matchAll(re)].map((m) => m[1]).join("\n");
}

describe("Explorador: una barra de controles (datos aulas, 1)", () => {
  it("fuente, filtros y resumen viven dentro de la misma barra", () => {
    const html = renderToStaticMarkup(<ExploradorBasesTab aulasState={conMarco} workspace={null} />);
    const barra = html.slice(html.indexOf('<header class="cmv2-expb-barra"'), html.indexOf("</header>"));
    expect(barra).toContain('aria-label="Base a explorar"');
    expect(barra).toContain('class="cmv2-expb-filtros"');
    expect(barra).toContain('class="cmv2-expb-nota"');
    // El resumen cierra la barra: va después de los controles.
    expect(barra.indexOf("cmv2-expb-nota")).toBeGreaterThan(barra.indexOf("cmv2-expb-filtros"));
  });
});

describe("Explorador: alto de la pestaña (datos aulas, 1)", () => {
  // 821 y no 721: a 1366x768 la pestaña deja unos 360 px bajo la cabecera del
  // diseño y dos paneles con scroll propio quedaban de 250 px. Ahí degrada al
  // scroll de la pestaña, igual que en las pantallas bajas de la gramática.
  const ALTO = "@media (min-height: 821px)";

  it("con alto suficiente, la superficie llena la pestaña", () => {
    expect(reglaEnMedia(ALTO, ".cmv2-definition-stack:has(> .cmv2-expb)")).toMatch(/flex\s*:\s*1 1 0/);
    expect(reglaEnMedia(ALTO, ".cmv2-expb-cuerpo")).toMatch(/min-height\s*:\s*0/);
  });

  it("con alto suficiente, lectura e índice son dueños de su scroll", () => {
    for (const sel of [".cmv2-expb-lectura", ".pulso-panel.cmv2-expb-indice .cmv2-expb-scroll"]) {
      expect(reglaEnMedia(ALTO, sel), sel).toMatch(/overflow-y\s*:\s*auto/);
    }
  });
});
