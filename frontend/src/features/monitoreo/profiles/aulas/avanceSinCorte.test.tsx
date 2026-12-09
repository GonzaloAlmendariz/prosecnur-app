import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AvanceSinCorte, esAvanceSinCorte } from "./AvanceSinCorte";

describe("Avance de cursos-horario sin corte (N4)", () => {
  it("solo Avance, sin corte y ya leído; Salidas y Control siguen con lo suyo", () => {
    expect(esAvanceSinCorte({ seccion: "avance", pestana: "resumen", corte: "", cargando: false })).toBe(true);
    expect(esAvanceSinCorte({ seccion: "avance", pestana: "resumen", corte: "2026-11-16T18:10:00", cargando: false })).toBe(false);
    expect(esAvanceSinCorte({ seccion: "avance", pestana: "resumen", corte: "", cargando: true })).toBe(false);
    expect(esAvanceSinCorte({ seccion: "avance", pestana: "salidas", corte: "", cargando: false })).toBe(false);
    expect(esAvanceSinCorte({ seccion: "control", pestana: "agenda", corte: "", cargando: false })).toBe(false);
  });

  it("Control sin plan importado ni corte también es un solo vacío, salvo Distribución", () => {
    expect(esAvanceSinCorte({ seccion: "control", pestana: "agenda", corte: "", cargando: false, planImportado: false })).toBe(true);
    expect(esAvanceSinCorte({ seccion: "control", pestana: "distribucion", corte: "", cargando: false, planImportado: false })).toBe(false);
    expect(esAvanceSinCorte({ seccion: "control", pestana: "agenda", corte: "2026-11-16T18:10:00", cargando: false, planImportado: false })).toBe(false);
    expect(esAvanceSinCorte({ seccion: "modelo", pestana: "metas", corte: "", cargando: false, planImportado: false })).toBe(false);
  });

  it("el vacío se clasifica para el QA y lleva el rótulo de la pestaña", () => {
    const html = renderToStaticMarkup(<AvanceSinCorte titulo="Resumen" vacio={<p>Falta importar el plan</p>} />);
    expect(html).toContain('data-audit-ready="vacio:sin-corte"');
    expect(html).toContain('aria-label="Resumen"');
    expect(html).toContain("Falta importar el plan");
  });
});
