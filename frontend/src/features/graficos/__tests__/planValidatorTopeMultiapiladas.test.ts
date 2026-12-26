import { describe, expect, test } from "vitest";
import type { Slide } from "../../../api/graficos";
import { laminasDeReparto } from "../multiapiladas/topeBarras";
import { validarPlan, type EntradaValidarPlan } from "../usePlanValidator";

// Gonzalo (2026-10-14): «mejor limitamos multiapiladas a 6 barras únicamente». Cada lámina lleva hasta seis: lo que pasa
// de ahí el motor lo reparte, y la revisión previa lo da como dato.

const variables = ["p1", "p2", "p3", "p4", "p5", "p6", "p7"].flatMap((name) => (
  ["docentes", "estudiantes"].map((source) => (
    { name, label: `Pregunta ${name}`, tipo: "select_one", seccion: "", list_name: "l", source }
  ))
));

function entrada(args: Record<string, unknown>, graficador = "p_barras_multiapiladas"): EntradaValidarPlan {
  const slides: Slide[] = [{ id: "s1", tipo: "p_slide_1_grafico", payload: { titulo: "Servicios", grafico: { graficador, args } } }];
  return {
    slides, presets: {}, wPresets: {}, overridesReusables: [], paletas: {}, iconos: [],
    slidesById: { p_slide_1_grafico: { titulo_humano: "Un gráfico", slots: ["grafico"] } },
    graficadoresById: {}, presetsByName: {}, variables, multi: true,
  };
}

const refs = (n: number) => Array.from({ length: n }, (_, i) => `docentes$p${i + 1}`);
const salen = (args: Record<string, unknown>, graficador?: string) => laminasDeReparto(entrada(args, graficador).slides[0].payload);

describe("una multiapilada de más de seis barras se reparte", () => {
  test("no es un pendiente ni detiene la exportación: el motor la dibuja en dos láminas", () => {
    expect(salen({ modo: "var", vars: refs(6) })).toBe(1);
    expect(salen({ modo: "var", vars: refs(7) })).toBe(2);
    const r = validarPlan(entrada({ modo: "var", vars: refs(7) }));
    expect(r.errors).toEqual([]);
    expect(r.issues.some((i) => i.message.includes("barras"))).toBe(false);
    expect(r.canExport).toBe(true);
  });

  test("por públicos cuenta cada referencia de cada tema", () => {
    const tema = (p: string) => [`docentes$${p}`, `estudiantes$${p}`];
    expect(salen({ modo: "var_cruce", vars: { tema_1: tema("p1"), tema_2: tema("p2"), tema_3: tema("p3") } })).toBe(1);
    expect(salen({ modo: "var_cruce", vars: { tema_1: tema("p1"), tema_2: tema("p2"), tema_3: tema("p3"), tema_4: tema("p4") } })).toBe(2);
  });

  test("los bloques suman", () => {
    const bloques = [{ modo: "var", vars: refs(4) }, { modo: "var", vars: ["estudiantes$p1", "estudiantes$p2", "estudiantes$p3"] }];
    expect(salen({ modo: "multilista", bloques })).toBe(2);
  });

  test("lo que abre por grupos no se cuenta, y otros gráficos no se reparten", () => {
    expect(salen({ modo: "var_cruce", vars: refs(7), cruces: "docentes$p7" })).toBe(1);
    expect(salen({ modo: "var", vars: refs(7) }, "p_barras_simples")).toBe(1);
  });
});
