import { describe, expect, test } from "vitest";
import { nodoPorClave } from "../../../lib/navegacion/manifiesto";
import { PANELES_POR_MODULO } from "../../../lib/navegacion/manifiesto";
import { PESTANAS_EDITOR, resolverPestanaEditor } from "./pestanaEditor";

describe("pestañas del editor de formularios", () => {
  test("doce pestañas en el rail, en el orden de trabajo, con Impreso al final", () => {
    // 2026-10-16: «Listas de opciones» deja de ser panel lateral y es pestaña, junto al Editor XLSForm.
    expect(PESTANAS_EDITOR.map((p) => p.key)).toEqual([
      "constructor", "hojas", "opciones", "cuestionario", "logica", "restricciones", "calculos", "filtros", "experimentos", "probar", "resumen", "impreso",
    ]);
    for (const p of PESTANAS_EDITOR) {
      expect(p.to).toBe(`/editor-xlsform?pestana=${p.key}`);
      expect(nodoPorClave(`editor-xlsform/formularios/${p.key}`), p.key).not.toBeNull();
    }
  });

  test("sin pestaña o con una que no existe abre el Constructor; los nombres de antes se leen como alias", () => {
    expect(resolverPestanaEditor(null)).toBe("constructor");
    expect(resolverPestanaEditor("no-existe")).toBe("constructor");
    expect(resolverPestanaEditor("impreso")).toBe("impreso");
    expect(resolverPestanaEditor("sheets")).toBe("hojas");
    expect(resolverPestanaEditor("catalogos")).toBe("opciones");
    expect(resolverPestanaEditor("summary")).toBe("resumen");
    expect(resolverPestanaEditor("pdf")).toBe("impreso");
  });

  test("lo transitorio sigue siendo panel: listas, editor de listas y lógica de SurveyMonkey", () => {
    const ids = (PANELES_POR_MODULO["editor-xlsform"] ?? []).map((p) => p.id);
    expect(ids).toEqual(expect.arrayContaining(["listas-opciones", "catalogos", "logica-surveymonkey"]));
  });
});

// Las pestañas de reglas usan el glifo de su columna en la Estructura (pedido de Gonzalo, 2026-12-03). Mata además
// la trampa del objeto literal: con `x["constructor"]` la pestaña Constructor recibía `Object` y el riel se caía.
describe("íconos del riel", () => {
  test("las pestañas de reglas usan el glifo de la Estructura y ninguna recibe Object", async () => {
    const { PESTANAS_EDITOR } = await import("./pestanaEditor");
    const marcas = await import("../kit/iconoDeMarca");
    const icono = (k: string) => PESTANAS_EDITOR.find((p) => p.key === k)?.icon;
    expect(icono("logica")).toBe(marcas.IconoCondicion);
    expect(icono("restricciones")).toBe(marcas.IconoRestriccion);
    expect(icono("calculos")).toBe(marcas.IconoCalculo);
    expect(icono("filtros")).toBe(marcas.IconoFiltro);
    expect(PESTANAS_EDITOR.every((p) => (p.icon as unknown) !== Object)).toBe(true);
  });
});
