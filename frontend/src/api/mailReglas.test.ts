import { describe, expect, it } from "vitest";

import { normalizeReglasDeCampana } from "./mailReglas";

describe("normalizeReglasDeCampana", () => {
  it("lee el contrato del motor, con escalares de R y vacíos como {}", () => {
    const r = normalizeReglasDeCampana({
      ok: true, campaign_id: "pregrado", contactos: true, efectivos: 200,
      siempre: { activo: true, entradas: "C001", personas: 1, no_encontradas: {}, ambiguas: [] },
      control: { activo: true, porcentaje: 20, semilla: 20261110, sorteado_en: "2026-12-06T13:00:00Z", etiquetado_en: "",
                 etiqueta: "Grupo de control, Pregrado", en_sorteo: 199, previstas: 40, personas: 40, desfasado: false },
      reciben_invitacion: 160,
    });
    expect(r.siempre.entradas).toEqual(["C001"]);
    expect(r.siempre.no_encontradas).toEqual([]);
    expect(r.control.semilla).toBe(20261110);
    expect(r.control.personas).toBe(40);
    expect(r.reciben_invitacion).toBe(160);
  });

  it("sin cuerpo, todo apagado y el porcentaje por defecto", () => {
    const r = normalizeReglasDeCampana(null);
    expect(r.siempre.activo).toBe(false);
    expect(r.control.activo).toBe(false);
    expect(r.control.porcentaje).toBe(20);
    expect(r.control.semilla).toBeNull();
  });
});
