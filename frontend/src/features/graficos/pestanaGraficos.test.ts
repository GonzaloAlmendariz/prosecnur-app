import { describe, expect, it } from "vitest";
import { PESTANAS_GRAFICOS, focoDeAliasGraficos, resolverPestanaGraficos } from "./pestanaGraficos";

describe("resolverPestanaGraficos", () => {
  it("aterriza en Láminas sin pestaña o con una desconocida", () => {
    expect(resolverPestanaGraficos(null)).toBe("laminas");
    expect(resolverPestanaGraficos("timeline")).toBe("laminas");
  });
  // GI1 (2026-12-19). Mata: que una pestaña nueva no esté en el catálogo y su enlace aterrice mudo en Láminas.
  it("abre Informe y Salida", () => {
    expect(resolverPestanaGraficos("informe")).toBe("informe");
    expect(resolverPestanaGraficos("Informe")).toBe("informe");
    expect(resolverPestanaGraficos("salida")).toBe("salida");
  });
  it("son cuatro pestañas, una por capa del informe", () => {
    expect(PESTANAS_GRAFICOS.map((p) => p.key)).toEqual(["laminas", "informe", "identidad", "salida"]);
    expect(PESTANAS_GRAFICOS.map((p) => p.label)).toEqual(["Láminas", "Informe", "Formato", "Salida"]);
  });
  // Mata: un enlace guardado con una clave vieja que aterriza mudo en Láminas, o un catálogo que vuelve a declararla.
  it("las claves viejas se leen como alias de las nuevas y el catálogo ya no las declara", () => {
    expect(resolverPestanaGraficos("vista-general")).toBe("laminas");
    expect(resolverPestanaGraficos("Vista_General")).toBe("laminas");
    expect(resolverPestanaGraficos("estilo")).toBe("identidad");
    expect(resolverPestanaGraficos("estilo-informe")).toBe("informe");
    expect(resolverPestanaGraficos("reglas")).toBe("informe");
    expect(resolverPestanaGraficos("plantillas")).toBe("informe");
    expect(resolverPestanaGraficos("word")).toBe("salida");
    const claves = PESTANAS_GRAFICOS.map((p) => p.key as string);
    for (const vieja of ["word", "reglas", "plantillas", "vista-general"]) expect(claves).not.toContain(vieja);
  });
  it("Reglas y Plantillas abren su parte de Informe; Word, la suya de Salida", () => {
    expect(focoDeAliasGraficos("reglas")).toBe("reglas");
    expect(focoDeAliasGraficos("estilo-informe")).toBe("reglas");
    expect(focoDeAliasGraficos("plantillas")).toBe("estilo-cliente");
    expect(focoDeAliasGraficos("word")).toBe("graficos");
    expect(focoDeAliasGraficos("informe")).toBeNull();
  });
  it("el Editor anterior se retiró: un enlace viejo abre Láminas", () => {
    expect(resolverPestanaGraficos("clasico")).toBe("laminas");
    expect(resolverPestanaGraficos("Clasico")).toBe("laminas");
  });
});
