/**
 * Contrato del sello (ADR 0146, ronda 3): `declaracion` y `tasa_unica`, el
 * aviso por caso y el rótulo de la columna de ajuste cuando el marco no aplica
 * el histórico.
 */
import { describe, expect, it } from "vitest";
import { normalizeCalcMuestraHistorico } from "../../../../../api/calcMuestraHistorico";
import { ajusteSoloReferencial, avisoDelSello, textoAjuste } from "../historicoModel";
import { historicoCrudo } from "./historicoFixture";

function conSello(sello: Record<string, unknown>, mutar?: (c: Record<string, unknown>) => void) {
  const c = historicoCrudo();
  c.sello = { ...(c.sello as Record<string, unknown>), ...sello };
  mutar?.(c);
  return normalizeCalcMuestraHistorico(c)!;
}

describe("normalizador del sello", () => {
  it("lee declaracion y tasa_unica", () => {
    const h = conSello({ estado: "declarado", declaracion: "tasa_unica", tasa_unica: 0.53 });
    expect(h.sello).toMatchObject({ declaracion: "tasa_unica", tasa_unica: 0.53 });
  });

  it("sin declaracion (o NULL de R como {}) queda en null", () => {
    expect(conSello({}).sello!.declaracion).toBeNull();
    expect(conSello({ declaracion: {} }).sello!.declaracion).toBeNull();
    expect(conSello({ declaracion: null }).sello!.declaracion).toBeNull();
  });

  it("tasa_unica solo cuenta con declaracion tasa_unica", () => {
    expect(conSello({ declaracion: "por_facultad", tasa_unica: 0.5 }).sello!.tasa_unica).toBeNull();
  });

  it("una declaracion desconocida deja el sello ilegible", () => {
    expect(conSello({ declaracion: "otra" }).sello).toBeNull();
  });
});

describe("aviso del sello, con su causa", () => {
  it("tasa única", () => {
    expect(avisoDelSello(conSello({ estado: "declarado", declaracion: "tasa_unica", tasa_unica: 0.53 }).sello)!.texto)
      .toBe("El marco usa una sola tasa para todas las facultades (53.0 %), declarada a mano.");
  });

  it("ajuste por facultad", () => {
    expect(avisoDelSello(conSello({ estado: "declarado", declaracion: "por_facultad" }).sello)!.texto)
      .toBe("El marco usa un ajuste por facultad declarado a mano.");
  });

  it("sello anterior pide reconstruir", () => {
    const a = avisoDelSello(conSello({ estado: "declarado", declaracion: "sello_anterior" }).sello)!;
    expect(a.texto).toBe("El marco se construyó con un estudio de referencia anterior; reconstrúyelo para usar el vigente.");
    expect(a.reconstruir).toBe(true);
  });

  it("desfasado pide reconstruir y vigente no avisa", () => {
    expect(avisoDelSello(conSello({ estado: "desfasado" }).sello)!.reconstruir).toBe(true);
    expect(avisoDelSello(conSello({ estado: "vigente" }).sello)).toBeNull();
  });
});

describe("columna de ajuste con el sello declarado", () => {
  const declarado = conSello({ estado: "declarado", declaracion: "por_facultad" }, (c) => {
    const ef = c.efectividad_por_facultad as Record<string, unknown>;
    for (const f of ef.facultades as Array<Record<string, unknown>>) {
      const usa = f.usa as Record<string, unknown>;
      // Lo que manda el motor (calc_muestra_historico_estudios.R,
      // .cm_historico_marcar_declarado): aplicado FALSE y declarado TRUE; el
      // motivo queda el que traía (nulo si el ajuste se habría aplicado).
      usa.aplicado = false;
      usa.declarado = true;
    }
  });

  it("se rotula como referencial y muestra lo que daría el histórico", () => {
    expect(ajusteSoloReferencial(declarado)).toBe(true);
    const usa = declarado.efectividad_por_facultad!.facultades[0]!.usa;
    expect(textoAjuste(usa, 12)).toBe("1.04");
    expect(textoAjuste({ ...usa, motivo: "k_insuficiente", k: 8 }, 12)).toBe("1, con 8 aulas de 12");
  });

  it("con el sello vigente la columna es la del ajuste aplicado", () => {
    expect(ajusteSoloReferencial(conSello({ estado: "vigente" }))).toBe(false);
  });
});

describe("estado de la pestaña por su contenido", () => {
  it("lista con estudios y sello al día; parcial sin estudios o con el marco por reconstruir", async () => {
    const { estadoPestanaHistorico } = await import("../historicoModel");
    expect(estadoPestanaHistorico(conSello({ estado: "vigente" }), false)).toBe("ready");
    expect(estadoPestanaHistorico(conSello({ estado: "sin_marco" }), false)).toBe("ready");
    expect(estadoPestanaHistorico(conSello({ estado: "desfasado" }), false)).toBe("working");
    expect(estadoPestanaHistorico(conSello({ estado: "declarado", declaracion: "sello_anterior" }), false)).toBe("working");
    expect(estadoPestanaHistorico(null, false)).toBe("working");
    expect(estadoPestanaHistorico(null, true)).toBe("ready");
  });
});
