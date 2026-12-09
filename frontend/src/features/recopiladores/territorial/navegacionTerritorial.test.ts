import { describe, expect, it } from "vitest";

import { PESTANAS_TERRITORIALES, SECCIONES_TERRITORIALES, ajustarAlEnvio, pestanasDeLaSeccion, resolverSeccionTerritorial } from "./navegacionTerritorial";

const rotulos = (envio: "ump" | "cuotas") => SECCIONES_TERRITORIALES.map((s) => ({
  id: s.id,
  label: s.label,
  tabs: pestanasDeLaSeccion(s.id as keyof typeof PESTANAS_TERRITORIALES, envio).map((t) => [t.id, t.label]),
}));

describe("Territorial: Origen, Material, Revisión y Entrega (ADR 0155 §1)", () => {
  it("con envío por UMP, las secciones y pestañas del prototipo con sus rótulos", () => {
    expect(rotulos("ump")).toEqual([
      { id: "origen", label: "Origen", tabs: [["manzanas", "Origen de la muestra"]] },
      { id: "material", label: "Material", tabs: [["ficha", "Ficha por UMP"], ["zona", "Hoja de zona"], ["ruteo", "Hoja de ruteo"], ["consolidados", "Hoja de consolidados"], ["codigos", "Códigos de resultado"], ["credenciales", "Credenciales y carta"]] },
      { id: "revision", label: "Revisión", tabs: [["hojas", "Material de una UMP"]] },
      { id: "entrega", label: "Entrega", tabs: [["paquetes", "Paquetes"], ["plan", "Plan de campo"], ["traspaso", "Traspaso a Monitoreo"]] },
    ]);
  });

  it("con envío por cuotas, las del prototipo por cuotas", () => {
    expect(rotulos("cuotas")).toEqual([
      { id: "origen", label: "Origen", tabs: [["zonas", "Zonas y cuotas"]] },
      { id: "material", label: "Material", tabs: [["conteo", "Hoja de conteo por zona"], ["codigos", "Códigos de resultado"], ["credenciales", "Credenciales y carta"]] },
      { id: "revision", label: "Revisión", tabs: [["hojas", "Hojas de conteo"]] },
      { id: "entrega", label: "Entrega", tabs: [["plan", "Encuestador por zona"], ["traspaso", "Traspaso a Monitoreo"]] },
    ]);
  });

  it("la tabla del resolvedor y el manifiesto no divergen", () => {
    for (const s of SECCIONES_TERRITORIALES) {
      expect(PESTANAS_TERRITORIALES[s.id as keyof typeof PESTANAS_TERRITORIALES]).toEqual((s.tabs ?? []).map((t) => t.id));
    }
  });

  it("una dirección vigente no cambia", () => {
    for (const [seccion, pestanas] of Object.entries(PESTANAS_TERRITORIALES)) {
      for (const pestana of pestanas) expect(resolverSeccionTerritorial(seccion, pestana)).toEqual({ seccion, pestana });
    }
  });

  it("las direcciones de antes se leen y van a la vista de hoy", () => {
    const casos = [
      [["unidades", "lista"], { seccion: "origen", pestana: "manzanas" }],
      [["unidades", null], { seccion: "origen", pestana: "manzanas" }],
      [["catalogo", "fichas"], { seccion: "material", pestana: "ficha" }],
      [["catalogo", "zonas"], { seccion: "material", pestana: "zona" }],
      [["catalogo", "ruteo"], { seccion: "material", pestana: "ruteo" }],
      [["catalogo", "consolidados"], { seccion: "material", pestana: "consolidados" }],
      [["catalogo", "codigos"], { seccion: "material", pestana: "codigos" }],
      [["catalogo", null], { seccion: "material", pestana: "ficha" }],
      [["paquetes", "armado"], { seccion: "entrega", pestana: "paquetes" }],
      [["paquetes", "codigos"], { seccion: "entrega", pestana: "paquetes" }],
      [["paquetes", null], { seccion: "entrega", pestana: "paquetes" }],
      [[null, "lista"], { seccion: "origen", pestana: "manzanas" }],
      [[null, "armado"], { seccion: "entrega", pestana: "paquetes" }],
    ] as const;
    for (const [[seccion, pestana], destino] of casos) {
      expect(resolverSeccionTerritorial(seccion, pestana), `${seccion}/${pestana}`).toEqual(destino);
    }
  });

  it("lo desconocido cae en la primera pestaña de su nivel", () => {
    expect(resolverSeccionTerritorial("entrega", "otra")).toEqual({ seccion: "entrega", pestana: "paquetes" });
    expect(resolverSeccionTerritorial("otra", null)).toEqual({ seccion: "origen", pestana: "manzanas" });
    expect(resolverSeccionTerritorial("constructor", "toString")).toEqual({ seccion: "origen", pestana: "manzanas" });
  });

  it("con el envío leído, una pestaña de la otra variante va a su equivalente", () => {
    expect(ajustarAlEnvio({ seccion: "origen", pestana: "manzanas" }, "cuotas")).toEqual({ seccion: "origen", pestana: "zonas" });
    expect(ajustarAlEnvio({ seccion: "material", pestana: "ficha" }, "cuotas")).toEqual({ seccion: "material", pestana: "conteo" });
    expect(ajustarAlEnvio({ seccion: "entrega", pestana: "paquetes" }, "cuotas")).toEqual({ seccion: "revision", pestana: "hojas" });
    expect(ajustarAlEnvio({ seccion: "origen", pestana: "zonas" }, "ump")).toEqual({ seccion: "origen", pestana: "manzanas" });
    expect(ajustarAlEnvio({ seccion: "material", pestana: "conteo" }, "ump")).toEqual({ seccion: "material", pestana: "ficha" });
    // Lo común a las dos variantes no se mueve; sin envío leído, nada se mueve.
    expect(ajustarAlEnvio({ seccion: "material", pestana: "codigos" }, "cuotas")).toEqual({ seccion: "material", pestana: "codigos" });
    expect(ajustarAlEnvio({ seccion: "entrega", pestana: "plan" }, "cuotas")).toEqual({ seccion: "entrega", pestana: "plan" });
    expect(ajustarAlEnvio({ seccion: "material", pestana: "ficha" }, null)).toEqual({ seccion: "material", pestana: "ficha" });
  });
});
