import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirResumen } from "./resumenModel";
import { construirRitmoDiario, escalaDeCuatroTramos, metaDelRitmo, umpCompletasDelRitmo } from "./ritmoDiarioModelo";
import { CORTE_DE_RESUMEN } from "./fixtures/corteDeResumen";

const UMP = { umpTotal: 3, umpCompletasDelCorte: 2 };

const conAvance = (extra: Record<string, unknown>, raiz: Record<string, unknown> = {}) => ({
  ...CORTE_DE_RESUMEN,
  ...raiz,
  advance: { ...CORTE_DE_RESUMEN.advance, ...extra },
}) as unknown as MonitoreoTerritorialDashboard;

describe("Avance › Resumen › Ritmo diario: el modelo", () => {
  it("ordena los días, acumula lo que cuenta y rotula con dd/mm", () => {
    const modelo = construirRitmoDiario(CORTE_DE_RESUMEN, UMP);
    expect(modelo.dias.map((dia) => [dia.rotulo, dia.cuentan, dia.acumulado, dia.faltan])).toEqual([
      ["13 jun", 14, 14, 22],
      ["14 jun", 12, 26, 10],
      ["16 jun", 11, 37, 0],
    ]);
    expect(modelo).toMatchObject({ meta: 36, acumulado: 37, faltan: 0, sinFecha: 0, mejorDia: { rotulo: "13 jun", cuentan: 14 } });
  });

  // Revisor, 1: Ritmo y Resumen leen la misma serie (`advance.daily`); `reports.daily` trae la lectura anterior.
  it("lee advance.daily antes que reports.daily, y las que no cuentan son el resto del día", () => {
    const corte = conAvance(
      { daily: [{ date: "2026-06-13", total: 102, validas: 95, revision: 2 }] },
      { daily: [{ date: "2026-06-13", total: 102, validas: 93, revision: 2 }] },
    );
    const [dia] = construirRitmoDiario(corte, UMP).dias;
    expect(dia).toMatchObject({ cuentan: 95, observacion: 2, noCuentan: 7, enCorte: 102 });
    // Sin la serie del avance, cae a la del tablero.
    const soloTablero = conAvance({ daily: [] }, { daily: [{ date: "2026-06-13", total: 10, validas: 9, revision: 0 }] });
    expect(construirRitmoDiario(soloTablero, UMP).dias[0].cuentan).toBe(9);
  });

  // Revisor, 2: las sin fecha salen de la fila "sin_fecha" del motor, no de una diferencia.
  it("las sin fecha se cuentan de su fila, y fechadas más sin fecha dan las que cuentan del corte", () => {
    const corte = conAvance({
      validas: 37,
      daily: [
        { date: "2026-06-13", total: 10, validas: 10, revision: 0 },
        { date: "sin_fecha", total: 28, validas: 27, revision: 0 },
      ],
    });
    const modelo = construirRitmoDiario(corte, UMP);
    expect(modelo.dias).toHaveLength(1);
    expect(modelo.sinFecha).toBe(27);
    expect(modelo.acumulado + modelo.sinFecha).toBe(37);
  });

  it("sin fila sin_fecha no hay aviso, aunque el acumulado no llegue a las del corte", () => {
    const corte = conAvance({ validas: 50, daily: [{ date: "2026-06-13", total: 10, validas: 10, revision: 0 }] });
    expect(construirRitmoDiario(corte, UMP).sinFecha).toBe(0);
  });

  it("con el fixture, los días fechados suman lo que cuenta el corte", () => {
    const modelo = construirRitmoDiario(CORTE_DE_RESUMEN, UMP);
    expect(modelo.acumulado + modelo.sinFecha).toBe(CORTE_DE_RESUMEN.advance?.validas);
  });

  // Revisor, 3: "Faltan para la meta" es la cifra de Resumen, max(0, meta − cuentan del corte).
  it("lo que falta para la meta sale del corte, no de la serie", () => {
    const corte = conAvance({ validas: 30, meta: 36, daily: [{ date: "2026-06-13", total: 20, validas: 20, revision: 0 }] });
    const modelo = construirRitmoDiario(corte, UMP);
    const resumen = construirResumen(corte);
    expect(modelo.faltan).toBe(6);
    expect(modelo.faltan).toBe(Math.max(0, resumen.meta - resumen.cuentan));
    expect(modelo.dias[0].faltan).toBe(16);
  });

  it("con envío por cuotas declara las sin cuota; sin cabecera no", () => {
    const corte = conAvance({ cuotas_cabecera: { meta: 36, cuentan_para_la_meta: 33, sin_cuota: 4, faltan: 3 } });
    const modelo = construirRitmoDiario(corte, UMP);
    expect(modelo.sinCuota).toBe(4);
    expect(modelo.faltan).toBe(3);
    expect(construirRitmoDiario(CORTE_DE_RESUMEN, UMP).sinCuota).toBeNull();
  });

  it("un día sin encuestas que cuentan no es el mejor día", () => {
    const modelo = construirRitmoDiario(conAvance({ validas: 0, daily: [{ date: "2026-06-13", total: 4, validas: 0, revision: 0 }] }), UMP);
    expect(modelo.mejorDia).toBeNull();
  });

  it("si la serie no trae UMP y el corte declara completas, es Sin dato y no cero", () => {
    expect(construirRitmoDiario(CORTE_DE_RESUMEN, UMP).ump).toEqual({ deLaSerie: null, delCorte: 2, total: 3 });
    expect(construirRitmoDiario(CORTE_DE_RESUMEN, { umpTotal: 3, umpCompletasDelCorte: 0 }).ump.deLaSerie).toBe(0);
    const conUmp = construirRitmoDiario(conAvance({ daily: [{ date: "2026-06-13", total: 4, validas: 4, revision: 0, new_complete_ump: 1 }] }), UMP);
    expect(conUmp.ump.deLaSerie).toBe(1);
    expect(conUmp.conUmpPorDia).toBe(true);
  });

  it("vacío y meta cero: ni días ni faltante inventado", () => {
    const vacio = construirRitmoDiario(null, { umpTotal: 0, umpCompletasDelCorte: 0 });
    expect(vacio).toMatchObject({ dias: [], acumulado: 0, faltan: 0, sinFecha: 0, mejorDia: null });
    expect(construirRitmoDiario(conAvance({ meta: 0, validas: 5, brecha: 0 }), UMP).faltan).toBe(0);
  });

  it("la meta es la de Resumen; sin ella, cuentan más lo que falta", () => {
    expect(metaDelRitmo(CORTE_DE_RESUMEN)).toBe(36);
    expect(metaDelRitmo({ advance: { validas: 30, brecha: 6, meta: null } } as unknown as MonitoreoTerritorialDashboard)).toBe(36);
    expect(metaDelRitmo(null)).toBe(0);
  });

  it("las dos escalas tienen cuatro tramos enteros que cubren el máximo", () => {
    expect(escalaDeCuatroTramos(14)).toEqual({ tope: 16, marcas: [0, 4, 8, 12, 16] });
    expect(escalaDeCuatroTramos(37)).toEqual({ tope: 40, marcas: [0, 10, 20, 30, 40] });
    expect(escalaDeCuatroTramos(1200)).toEqual({ tope: 1200, marcas: [0, 300, 600, 900, 1200] });
    expect(escalaDeCuatroTramos(2).tope).toBeGreaterThanOrEqual(2);
    expect(escalaDeCuatroTramos(0).marcas).toHaveLength(5);
  });
});

// W16: "Sin dato. La serie diaria no las trae; el corte declara 145" escondía una cifra que sí estaba.
describe("UMP completas de Ritmo diario", () => {
  it("sin la serie, muestra la cifra del corte con su fuente", () => {
    expect(umpCompletasDelRitmo({ deLaSerie: null, delCorte: 145, total: 150 })).toEqual({ cifra: 145, detalle: "de 150, según el corte" });
    expect(umpCompletasDelRitmo({ deLaSerie: null, delCorte: 2, total: 0 })).toEqual({ cifra: 2, detalle: "Según el corte" });
  });

  it("con la serie, la cifra de la serie sobre la hoja de ruta", () => {
    expect(umpCompletasDelRitmo({ deLaSerie: 1, delCorte: 2, total: 3 })).toEqual({ cifra: 1, detalle: "de 3 en la hoja de ruta" });
  });
});
