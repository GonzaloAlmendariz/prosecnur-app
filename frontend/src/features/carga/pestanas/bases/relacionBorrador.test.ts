import { describe, expect, it } from "vitest";
import { resolveCargaTopology, type CargaTopologyInput } from "../../CargaTopologyModel";
import { accionDeAplicar, hayCambioPorAplicar, intencionVigente, resolucionConBorrador } from "./relacionBorrador";

function entrada(parcial: Partial<CargaTopologyInput> = {}): CargaTopologyInput {
  return { intent: null, hasStudy: false, baseCount: 0, hasInstrument: false, hasData: false, processingMode: null, integratedBaseCount: 0, ...parcial };
}

describe("relacionBorrador (C-06)", () => {
  it("el borrador se ve en la decisión sin tocar lo vigente", () => {
    const vigente = resolveCargaTopology(entrada({ intent: "single" }));
    expect(intencionVigente(vigente, "single")).toBe("single");
    const conBorrador = resolucionConBorrador(vigente, "integrated");
    expect(conBorrador.mode).toBe("multi");
    expect(conBorrador.strategy).toBe("integrated");
    expect(resolucionConBorrador(vigente, null)).toBe(vigente);
  });

  it("solo hay algo que aplicar si el borrador difiere de lo vigente", () => {
    const vigente = resolveCargaTopology(entrada({ intent: "separate" }));
    expect(hayCambioPorAplicar(vigente, "separate", null)).toBe(false);
    expect(hayCambioPorAplicar(vigente, "separate", "separate")).toBe(false);
    expect(hayCambioPorAplicar(vigente, "separate", "independent")).toBe(true);
    expect(hayCambioPorAplicar(vigente, "separate", "single")).toBe(true);
  });

  it("lo fijado por el estudio no lo mueve el borrador", () => {
    const preparado = resolveCargaTopology(entrada({ hasStudy: true, processingMode: "multibase", intent: "separate" }));
    expect(preparado.modeLocked).toBe(true);
    expect(resolucionConBorrador(preparado, "independent").strategy).toBe("independent");
    const conBases = resolveCargaTopology(entrada({ hasStudy: true, baseCount: 2, processingMode: "multibase" }));
    expect(resolucionConBorrador(conBases, "integrated").strategy).toBe("separate");
    expect(hayCambioPorAplicar(conBases, null, "separate")).toBe(false);
  });

  it("sin nada decidido rige una base: elegir Una base no es un cambio (2.2)", () => {
    const sinDecidir = resolveCargaTopology(entrada());
    expect(sinDecidir.mode).toBe("undecided");
    expect(intencionVigente(sinDecidir, null)).toBe("single");
    expect(hayCambioPorAplicar(sinDecidir, null, "single")).toBe(false);
  });

  it("Varias bases sin elegir cómo se relacionan no se aplica (2.3)", () => {
    const vigente = resolveCargaTopology(entrada({ intent: "single" }));
    expect(hayCambioPorAplicar(vigente, "single", "multi")).toBe(false);
    expect(hayCambioPorAplicar(vigente, "single", "separate")).toBe(true);
  });
});

describe("accionDeAplicar (2.4)", () => {
  const base = { porActivar: false, estrategiaPorActivar: null };

  it("una relación de varias bases sobre un estudio sin preparar lo prepara en el mismo paso", () => {
    const vigente = resolveCargaTopology(entrada({ hasInstrument: true, hasData: true }));
    expect(accionDeAplicar({ ...base, resolucion: vigente, intencion: null, borrador: "integrated", preparado: false }))
      .toEqual({ tipo: "preparar", estrategia: "integrated" });
  });

  it("con el estudio ya preparado, o volviendo a una base, solo escribe la relación", () => {
    const preparado = resolveCargaTopology(entrada({ hasStudy: true, processingMode: "multibase", intent: "separate" }));
    expect(accionDeAplicar({ ...base, resolucion: preparado, intencion: "separate", borrador: "independent", preparado: true }))
      .toEqual({ tipo: "relacion", intencion: "independent" });
    const plan = resolveCargaTopology(entrada({ intent: "separate" }));
    expect(accionDeAplicar({ ...base, resolucion: plan, intencion: "separate", borrador: "single", preparado: false }))
      .toEqual({ tipo: "relacion", intencion: "single" });
  });

  it("Varias bases sin relación no hace nada", () => {
    const vigente = resolveCargaTopology(entrada());
    expect(accionDeAplicar({ ...base, resolucion: vigente, intencion: null, borrador: "multi", preparado: false }))
      .toEqual({ tipo: "ninguna" });
  });

  it("una preparación que quedó a medias se reintenta con Aplicar, sin borrador o con la misma relación", () => {
    const plan = resolveCargaTopology(entrada({ intent: "separate" }));
    const pendiente = { porActivar: true, estrategiaPorActivar: "separate" as const, resolucion: plan, intencion: "separate" as const, preparado: false };
    expect(accionDeAplicar({ ...pendiente, borrador: null })).toEqual({ tipo: "preparar", estrategia: "separate" });
    expect(accionDeAplicar({ ...pendiente, borrador: "separate" })).toEqual({ tipo: "preparar", estrategia: "separate" });
  });
});
