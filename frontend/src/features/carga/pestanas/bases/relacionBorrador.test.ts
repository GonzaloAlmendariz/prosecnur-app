import { describe, expect, it } from "vitest";
import { resolveCargaTopology, type CargaTopologyInput } from "../../CargaTopologyModel";
import { hayCambioPorAplicar, intencionVigente, resolucionConBorrador } from "./relacionBorrador";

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
});
