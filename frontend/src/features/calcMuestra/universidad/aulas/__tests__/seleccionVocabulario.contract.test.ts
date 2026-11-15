/**
 * QA final de aulas, ítem 7: Selección con el vocabulario de la casa.
 *
 * En hsvg2026 la pestaña decía "Sortear con…", "Con qué se sortea y qué se
 * sorteó antes", "determinan el sorteo", "score del objetivo" y, en las celdas
 * de la certificación, "2025/CH 393". El término es "selección aleatoria"; el
 * puntaje se nombra en castellano; la cifra calibrada dice de qué estudio sale.
 *
 * Se lee el texto que pinta cada archivo sin comentarios: los identificadores
 * (`metodoParaSortear`) no son texto visible y no cuentan.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const ARCHIVOS = [
  "AulasSeleccionTab.tsx",
  "ClassroomLabCommandBar.tsx",
  "CertificacionFacultadCard.tsx",
  "CoberturaObjetivoStrip.tsx",
  "ClassroomSelectionPanels.tsx",
  "AulaInspectorPanel.tsx",
  "FijasPendientesAviso.tsx",
];

function visible(archivo: string): string {
  const src = readFileSync(resolve(__dirname, "..", archivo), "utf8");
  return src
    .replace(/\{\/\*[^]*?\*\/\}/g, "")
    .replace(/\/\*[^]*?\*\//g, "")
    .replace(/^\s*\/\/.*$/gm, "")
    .replace(/\s\/\/ .*$/gm, "");
}

describe("Selección: vocabulario de la casa", () => {
  for (const archivo of ARCHIVOS) {
    it(`${archivo} no dice sorteo ni score`, () => {
      const t = visible(archivo);
      expect(t).not.toMatch(/(?<![.\w])[Ss]orte(o|a|ar|ó|os|ado)\b/);
      expect(t).not.toMatch(/Sortear con/);
      expect(t).not.toMatch(/\bscore del\b/);
    });
  }

  it("la cifra calibrada no se rotula con año/CH", () => {
    expect(visible("CertificacionFacultadCard.tsx")).not.toMatch(/\}\/CH\b/);
  });

  it("el porcentaje de cobertura lleva espacio antes de %", () => {
    expect(visible("CoberturaObjetivoStrip.tsx")).toMatch(/pctConEspacio|\} %/);
  });
});
