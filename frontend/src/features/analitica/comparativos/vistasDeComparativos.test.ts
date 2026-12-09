import { describe, expect, it } from "vitest";

import { vistaPedida, vistasDisponibles } from "./vistasDeComparativos";

describe("vistas de Comparativos (D6)", () => {
  it("cada estudio ofrece las vistas que le corresponden", () => {
    expect(vistasDisponibles({ serie: true, tablasMultibase: true })).toEqual(["serie", "tablas", "panel"]);
    expect(vistasDisponibles({ serie: true, tablasMultibase: false })).toEqual(["serie", "panel"]);
    expect(vistasDisponibles({ serie: false, tablasMultibase: true })).toEqual(["tablas"]);
    expect(vistasDisponibles({ serie: false, tablasMultibase: false })).toEqual([]);
  });

  it("la dirección elige la vista; una que el estudio no ofrece cae en la primera que sí", () => {
    const todas = vistasDisponibles({ serie: true, tablasMultibase: true });
    expect(vistaPedida(null, todas)).toBe("serie");
    expect(vistaPedida("tablas-multibase", todas)).toBe("tablas");
    expect(vistaPedida("base-panel", todas)).toBe("panel");
    // Los paneles laterales de la serie (cruces, notas, resumen) no cambian de vista.
    expect(vistaPedida("comparativo-cruces", todas)).toBe("serie");
    expect(vistaPedida("base-panel", ["tablas"])).toBe("tablas");
    expect(vistaPedida(null, [])).toBeNull();
  });
});
