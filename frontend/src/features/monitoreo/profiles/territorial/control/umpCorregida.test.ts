import { describe, expect, it } from "vitest";
import { normalizeCasosDeUmp } from "../../../../../api/monitoreoCasosUmp";
import { construirBandeja } from "./bandejaModel";
import { construirRecorrido } from "./recorridoModel";
import { lineaDeUmpCorregida, rotuloDeUmpEscrita, umpCorregidaDeLaFila } from "./umpCorregida";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";

describe("UMP corregida en Conciliación", () => {
  it("cuenta la corrección del formulario y la del valor solo si cambia el número", () => {
    expect(umpCorregidaDeLaFila({ declared_ump_raw: "64", advance_block_ump: "63", advance_block_match_source: "reconciliation_response" })).toBe(true);
    // "UMP83" a 83 es un arreglo de formato: el encuestador escribió la UMP correcta.
    expect(umpCorregidaDeLaFila({ declared_ump_raw: "UMP83", advance_block_ump: "83", advance_block_match_source: "reconciliation_ump_value" })).toBe(false);
    expect(umpCorregidaDeLaFila({ declared_ump_raw: "UMP 083", advance_block_ump: "UMP 83", advance_block_match_source: "reconciliation_ump_value" })).toBe(false);
    // Un reemplazo agrupa en su titular: R64.1 en la 64 no es corrección; en la 65 sí.
    expect(umpCorregidaDeLaFila({ declared_ump_raw: "R64.1", advance_block_ump: "64", advance_block_match_source: "reconciliation_ump_value" })).toBe(false);
    expect(umpCorregidaDeLaFila({ declared_ump_raw: "r64.1", advance_block_ump: "65", advance_block_match_source: "reconciliation_ump_value" })).toBe(true);
    expect(umpCorregidaDeLaFila({ declared_ump_raw: "65", advance_block_ump: "64", advance_block_match_source: "reconciliation_ump_value" })).toBe(true);
    expect(umpCorregidaDeLaFila({ declared_ump_raw: "64", advance_block_ump: "63", advance_block_match_source: "literal" })).toBe(false);
    expect(umpCorregidaDeLaFila({})).toBe(false);
  });

  it("dice qué escribió el encuestador con el rótulo de la app", () => {
    expect(lineaDeUmpCorregida({ umpEscrita: "64", umpCorregida: true })).toBe("UMP corregida en Conciliación: el encuestador escribió 64.");
    expect(lineaDeUmpCorregida({ umpEscrita: "r 64.1", umpCorregida: true })).toBe("UMP corregida en Conciliación: el encuestador escribió R64.1.");
    expect(rotuloDeUmpEscrita("UMP 64")).toBe("64");
    expect(lineaDeUmpCorregida({ umpEscrita: "64", umpCorregida: false })).toBeNull();
    expect(lineaDeUmpCorregida({ umpEscrita: "", umpCorregida: true })).toBeNull();
    expect(lineaDeUmpCorregida({})).toBeNull();
  });

  it("casos-ump normaliza lo escrito y la corrección, con valores por defecto en un motor anterior", () => {
    const { casos } = normalizeCasosDeUmp({
      casos: [
        { id: "c64", ump_escrita: "64", ump_corregida: true },
        { id: "f83", ump_escrita: "UMP83", ump_corregida: false },
        { id: "viejo" },
      ],
    });
    expect(casos.map((caso) => [caso.umpEscrita, caso.umpCorregida])).toEqual([["64", true], ["UMP83", false], ["", false]]);
  });

  it("GPS de la jornada lee la corrección de la fila de la auditoría", () => {
    const fila = (response_id: string, raw: string, ump: string, fuente: string) => ({
      row_index: 1, response_id, district_code: "", distrito: "LOS OLIVOS", ubigeo: "150117",
      pulso_code: "P900", responsible_display: "P900", submission_date_iso: "2026-06-17", submission_hour: "10:00:00",
      declared_ump_raw: raw, declared_ump_normalized: raw, advance_block_ump: ump, advance_block_match_source: fuente,
    });
    const corte = {
      response_audit: [fila("c64", "64", "63", "reconciliation_response"), fila("f83", "UMP83", "83", "reconciliation_ump_value")],
    } as unknown as MonitoreoTerritorialDashboard;
    const formularios = construirRecorrido(corte).aplicadores.flatMap((a) => a.jornadas.flatMap((j) => j.formularios));
    const porId = new Map(formularios.map((formulario) => [formulario.id, formulario]));
    expect(lineaDeUmpCorregida(porId.get("c64") ?? {})).toBe("UMP corregida en Conciliación: el encuestador escribió 64.");
    expect(lineaDeUmpCorregida(porId.get("f83") ?? {})).toBeNull();
  });

  it("la Bandeja lleva lo escrito y la corrección de cada caso", () => {
    const caso = (id: string, escrita: string, corregida: boolean) => ({
      id, response_id: id, type: "gps", reason: "gps_muy_lejos", motivo: "gps_lejos", action: "map", district: "LOS OLIVOS",
      responsible: "P900", ump: escrita, ump_escrita: escrita, ump_corregida: corregida, geo_estado: "geo_revision",
    });
    const consultas = {
      internal_queries: { review_cases: [caso("c64", "64", true), caso("f83", "UMP83", false)] },
    } as unknown as MonitoreoTerritorialDashboard;
    const porId = new Map(construirBandeja(consultas).casos.map((c) => [c.responseId, c]));
    expect(lineaDeUmpCorregida(porId.get("c64") ?? {})).toBe("UMP corregida en Conciliación: el encuestador escribió 64.");
    expect(lineaDeUmpCorregida(porId.get("f83") ?? {})).toBeNull();
  });
});
