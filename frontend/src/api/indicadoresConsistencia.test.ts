import { describe, expect, it } from "vitest";

import { normalizarResumenDeIndicador } from "./indicadores";

describe("consistencia interna en el resumen de un indicador", () => {
  it("lee el alfa, las preguntas y los casos completos", () => {
    const r = normalizarResumenDeIndicador({ total: {}, consistencia: { alfa: 0.8123, preguntas: 3, casos: 160, motivo: null } });
    expect(r.consistencia).toEqual({ alfa: 0.8123, preguntas: 3, casos: 160, motivo: null });
  });

  it("sin alfa publicable conserva el motivo; sin consistencia queda en null", () => {
    expect(normalizarResumenDeIndicador({ total: {}, consistencia: { alfa: null, preguntas: 2, casos: 12, motivo: "Menos de 30 casos respondieron todas las preguntas." } }).consistencia)
      .toEqual({ alfa: null, preguntas: 2, casos: 12, motivo: "Menos de 30 casos respondieron todas las preguntas." });
    expect(normalizarResumenDeIndicador({ total: {}, consistencia: null }).consistencia).toBeNull();
    expect(normalizarResumenDeIndicador({ total: {} }).consistencia).toBeNull();
  });
});
