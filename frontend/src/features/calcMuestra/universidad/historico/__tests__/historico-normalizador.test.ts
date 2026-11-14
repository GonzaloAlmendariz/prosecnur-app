import { describe, expect, it } from "vitest";
import {
  normalizeCalcMuestraHistorico,
  normalizeCalcMuestraHistoricoDetalle,
} from "../../../../../api/calcMuestraHistorico";
import { envolverEscalares, historicoCrudo } from "./historicoFixture";

describe("normalizeCalcMuestraHistorico", () => {
  it("lee la forma válida que publica el motor", () => {
    const h = normalizeCalcMuestraHistorico(historicoCrudo());
    expect(h).not.toBeNull();
    expect(h!.referencia_id).toBe("estudio-a");
    expect(h!.efectividad_modo).toBe("referencia");
    expect(h!.estudios.map((e) => [e.id, e.anio, e.es_referencia])).toEqual([
      ["estudio-a", 2025, true],
      ["estudio-b", 2024, false],
    ]);
    expect(h!.estudios[0]!.total_estudio).toEqual({ efectivas: 600, elegibles: 1000, tasa: 0.6, k: 30 });
    const ef = h!.efectividad_por_facultad!;
    expect(ef.k_minimo).toBe(12);
    expect(ef.facultades).toHaveLength(2);
    expect(ef.facultades[0]!.usa).toMatchObject({ origen: "referencia", tasa: 0.62, multiplicador: 1.04, aplicado: true, motivo: null });
    expect(ef.facultades[1]!.por_estudio[1]).toMatchObject({ multiplicador: null, insuficiente: true, k: 8 });
    expect(h!.sello).toMatchObject({ estado: "vigente", reconstruir_marco: false });
  });

  it("tolera escalares envueltos en arreglos de uno (jsonlite)", () => {
    const h = normalizeCalcMuestraHistorico(envolverEscalares(historicoCrudo()));
    expect(h).toEqual(normalizeCalcMuestraHistorico(historicoCrudo()));
  });

  it("lista vacía: NULL de R llega como {} y se lee como sin referencia", () => {
    const crudo = { ...historicoCrudo(), estudios: [], referencia_id: {}, efectividad_por_facultad: {} };
    const h = normalizeCalcMuestraHistorico(crudo);
    expect(h).not.toBeNull();
    expect(h!.estudios).toEqual([]);
    expect(h!.referencia_id).toBeNull();
    expect(h!.efectividad_por_facultad).toBeNull();
  });

  it("año NA llega como null y queda sin año, no inventado", () => {
    const crudo = historicoCrudo();
    (crudo.estudios as Array<Record<string, unknown>>)[1]!.anio = null;
    expect(normalizeCalcMuestraHistorico(crudo)!.estudios[1]!.anio).toBeNull();
  });

  describe("cierra en falso", () => {
    const roto = (mutar: (c: Record<string, unknown>) => void) => {
      const c = historicoCrudo();
      mutar(c);
      return normalizeCalcMuestraHistorico(c);
    };
    it("con otro esquema", () => expect(roto((c) => { c.schema = "otro/v9"; })).toBeNull());
    it("con un modo desconocido", () => expect(roto((c) => { c.efectividad_modo = "media"; })).toBeNull());
    it("con un estudio sin id", () =>
      expect(roto((c) => { delete (c.estudios as Array<Record<string, unknown>>)[1]!.id; })).toBeNull());
    it("con un estudio sin total", () =>
      expect(roto((c) => { delete (c.estudios as Array<Record<string, unknown>>)[0]!.total_estudio; })).toBeNull());
    it("con una referencia que no está en la lista", () => expect(roto((c) => { c.referencia_id = "otro"; })).toBeNull());
    it("con estudios y sin referencia", () => expect(roto((c) => { c.referencia_id = {}; })).toBeNull());
    it("si es_referencia no coincide con referencia_id", () =>
      expect(roto((c) => { (c.estudios as Array<Record<string, unknown>>)[1]!.es_referencia = true; })).toBeNull());
    it("con ids repetidos", () =>
      expect(roto((c) => { (c.estudios as Array<Record<string, unknown>>)[1]!.id = "estudio-a"; })).toBeNull());
    it("sin raíz", () => {
      expect(normalizeCalcMuestraHistorico(null)).toBeNull();
      expect(normalizeCalcMuestraHistorico("x")).toBeNull();
    });
  });

  it("un bloque por facultad roto anula ese bloque, no la lista", () => {
    const c = historicoCrudo();
    const ef = c.efectividad_por_facultad as Record<string, unknown>;
    delete ((ef.facultades as Array<Record<string, unknown>>)[0]!.usa as Record<string, unknown>).multiplicador;
    const h = normalizeCalcMuestraHistorico(c);
    expect(h).not.toBeNull();
    expect(h!.estudios).toHaveLength(2);
    expect(h!.efectividad_por_facultad).toBeNull();
  });

  it("un sello con estado desconocido queda en null", () => {
    const c = historicoCrudo();
    (c.sello as Record<string, unknown>).estado = "raro";
    expect(normalizeCalcMuestraHistorico(c)!.sello).toBeNull();
  });
});

describe("normalizeCalcMuestraHistoricoDetalle", () => {
  it("sin un agregado válido cierra en falso", () => {
    const estudio = (historicoCrudo().estudios as unknown[])[1] as Record<string, unknown>;
    expect(normalizeCalcMuestraHistoricoDetalle({ ...estudio, referencia_asistencia: { schema: "x" } })).toBeNull();
    expect(normalizeCalcMuestraHistoricoDetalle({ ...estudio })).toBeNull();
  });
});

describe("campos nuevos del normalizador", () => {
  it("las equivalencias de un estudio que no existe se descartan", () => {
    const c = historicoCrudo();
    c.equivalencias = [
      { estudio_id: "estudio-a", facultad_origen: "A", facultad_marco: "Derecho" },
      { estudio_id: "otro", facultad_origen: "B", facultad_marco: "Derecho" },
    ];
    expect(normalizeCalcMuestraHistorico(c)!.equivalencias).toEqual([
      { estudio_id: "estudio-a", facultad_origen: "A", facultad_marco: "Derecho" },
    ]);
  });
});
