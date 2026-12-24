import { afterEach, describe, expect, it, vi } from "vitest";

import { PESTANAS_TERRITORIALES, SECCIONES_TERRITORIALES, ajustarAlEnvio, pestanasDeLaSeccion, recordarVariante, resolverSeccionTerritorial, varianteDeLaBarra } from "./navegacionTerritorial";

const rotulos = (envio: "ump" | "cuotas") => SECCIONES_TERRITORIALES.map((s) => ({
  id: s.id,
  label: s.label,
  tabs: pestanasDeLaSeccion(s.id as keyof typeof PESTANAS_TERRITORIALES, envio).map((t) => [t.id, t.label]),
}));

describe("Territorial: las cinco etapas (ADR 0161)", () => {
  it("con envío por UMP, las etapas y pestañas con sus rótulos", () => {
    expect(rotulos("ump")).toEqual([
      { id: "preparacion", label: "Preparación", tabs: [["manzanas", "Origen de la muestra"], ["ficha", "Ficha por UMP"], ["zona", "Hoja de zona"], ["ruteo", "Hoja de ruteo"], ["consolidados", "Hoja de consolidados"], ["codigos", "Códigos de resultado"], ["credenciales", "Credenciales y carta"]] },
      { id: "revision", label: "Revisión", tabs: [["hojas", "Material de una UMP"]] },
      { id: "salida", label: "Salida a campo", tabs: [["paquetes", "Paquetes"], ["plan", "Plan de campo"]] },
      { id: "seguimiento", label: "Seguimiento", tabs: [["reemplazos", "Reemplazos puntuales"]] },
      { id: "cierre", label: "Cierre", tabs: [["traspaso", "Traspaso a Monitoreo"]] },
    ]);
  });

  it("con envío por cuotas, sin Seguimiento: no hay reemplazos puntuales", () => {
    expect(rotulos("cuotas")).toEqual([
      { id: "preparacion", label: "Preparación", tabs: [["zonas", "Zonas y cuotas"], ["conteo", "Hoja de conteo por zona"], ["codigos", "Códigos de resultado"], ["credenciales", "Credenciales y carta"]] },
      { id: "revision", label: "Revisión", tabs: [["hojas", "Hojas de conteo"]] },
      { id: "salida", label: "Salida a campo", tabs: [["plan", "Encuestador por zona"]] },
      { id: "seguimiento", label: "Seguimiento", tabs: [] },
      { id: "cierre", label: "Cierre", tabs: [["traspaso", "Traspaso a Monitoreo"]] },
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
      [["unidades", "lista"], { seccion: "preparacion", pestana: "manzanas" }],
      [["unidades", null], { seccion: "preparacion", pestana: "manzanas" }],
      [["catalogo", "fichas"], { seccion: "preparacion", pestana: "ficha" }],
      [["catalogo", "zonas"], { seccion: "preparacion", pestana: "zona" }],
      [["catalogo", "ruteo"], { seccion: "preparacion", pestana: "ruteo" }],
      [["catalogo", "consolidados"], { seccion: "preparacion", pestana: "consolidados" }],
      [["catalogo", "codigos"], { seccion: "preparacion", pestana: "codigos" }],
      [["catalogo", null], { seccion: "preparacion", pestana: "ficha" }],
      [["paquetes", "armado"], { seccion: "salida", pestana: "paquetes" }],
      [["paquetes", null], { seccion: "salida", pestana: "paquetes" }],
      [[null, "lista"], { seccion: "preparacion", pestana: "manzanas" }],
      [[null, "armado"], { seccion: "salida", pestana: "paquetes" }],
      // ADR 0155: Origen, Material, Revisión y Entrega.
      [["origen", "zonas"], { seccion: "preparacion", pestana: "zonas" }],
      [["origen", null], { seccion: "preparacion", pestana: "manzanas" }],
      [["material", "credenciales"], { seccion: "preparacion", pestana: "credenciales" }],
      [["material", null], { seccion: "preparacion", pestana: "ficha" }],
      [["entrega", "plan"], { seccion: "salida", pestana: "plan" }],
      [["entrega", "traspaso"], { seccion: "cierre", pestana: "traspaso" }],
      [["entrega", null], { seccion: "salida", pestana: "paquetes" }],
    ] as const;
    for (const [[seccion, pestana], destino] of casos) {
      expect(resolverSeccionTerritorial(seccion, pestana), `${seccion}/${pestana}`).toEqual(destino);
    }
  });

  it("lo desconocido cae en la primera pestaña de su nivel", () => {
    expect(resolverSeccionTerritorial("salida", "otra")).toEqual({ seccion: "salida", pestana: "paquetes" });
    expect(resolverSeccionTerritorial("otra", null)).toEqual({ seccion: "preparacion", pestana: "manzanas" });
    expect(resolverSeccionTerritorial("constructor", "toString")).toEqual({ seccion: "preparacion", pestana: "manzanas" });
  });

  it("con el envío leído, una pestaña de la otra variante va a su equivalente", () => {
    expect(ajustarAlEnvio({ seccion: "preparacion", pestana: "manzanas" }, "cuotas")).toEqual({ seccion: "preparacion", pestana: "zonas" });
    expect(ajustarAlEnvio({ seccion: "preparacion", pestana: "ficha" }, "cuotas")).toEqual({ seccion: "preparacion", pestana: "conteo" });
    expect(ajustarAlEnvio({ seccion: "salida", pestana: "paquetes" }, "cuotas")).toEqual({ seccion: "revision", pestana: "hojas" });
    expect(ajustarAlEnvio({ seccion: "seguimiento", pestana: "reemplazos" }, "cuotas")).toEqual({ seccion: "salida", pestana: "plan" });
    expect(ajustarAlEnvio({ seccion: "preparacion", pestana: "zonas" }, "ump")).toEqual({ seccion: "preparacion", pestana: "manzanas" });
    expect(ajustarAlEnvio({ seccion: "preparacion", pestana: "conteo" }, "ump")).toEqual({ seccion: "preparacion", pestana: "ficha" });
    // Lo común a las dos variantes no se mueve; sin envío leído, nada se mueve.
    expect(ajustarAlEnvio({ seccion: "preparacion", pestana: "codigos" }, "cuotas")).toEqual({ seccion: "preparacion", pestana: "codigos" });
    expect(ajustarAlEnvio({ seccion: "salida", pestana: "plan" }, "cuotas")).toEqual({ seccion: "salida", pestana: "plan" });
    expect(ajustarAlEnvio({ seccion: "preparacion", pestana: "ficha" }, null)).toEqual({ seccion: "preparacion", pestana: "ficha" });
  });
});

describe("la barra mientras se lee la muestra", () => {
  afterEach(() => vi.unstubAllGlobals());
  const conMemoria = () => {
    const datos = new Map<string, string>();
    vi.stubGlobal("window", { localStorage: { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v) } });
  };
  const comun = { seccion: "preparacion", pestana: "codigos" } as const;

  it("usa la última variante de la campaña y no mezcla las dos", () => {
    conMemoria();
    recordarVariante("campo", "cuotas");
    const ids = pestanasDeLaSeccion("preparacion", varianteDeLaBarra(null, comun, "campo")).map((t) => t.id);
    expect(ids).toEqual(["zonas", "conteo", "codigos", "credenciales"]);
    expect(varianteDeLaBarra(null, comun, "otra")).toBe("ump");
  });

  it("la pestaña abierta manda sobre el recuerdo, y el envío leído sobre las dos", () => {
    conMemoria();
    recordarVariante("campo", "ump");
    const zonas = { seccion: "preparacion", pestana: "zonas" } as const;
    expect(varianteDeLaBarra(null, zonas, "campo")).toBe("cuotas");
    expect(varianteDeLaBarra("ump", zonas, "campo")).toBe("ump");
  });

  it("cada pestaña de una sección lleva un ícono propio", () => {
    for (const envio of ["ump", "cuotas"] as const) {
      const iconos = pestanasDeLaSeccion("preparacion", envio).map((t) => t.icon);
      expect(new Set(iconos).size).toBe(iconos.length);
    }
  });
});
