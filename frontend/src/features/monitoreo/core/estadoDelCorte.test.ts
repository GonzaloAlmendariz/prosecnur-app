import { describe, expect, it } from "vitest";
import { diasDesdeElCorte, estadoDelModo, type CorteDelEstado } from "./barraComun";

const AHORA = new Date("2026-12-23T21:00:00Z");
const estado = (corte: CorteDelEstado) => estadoDelModo({
  actualizando: false, cargando: false, hayEstado: true, generationStatus: "complete", pendienteDeRecalcular: false, error: "", corte, ahora: AHORA,
});

describe("el estado del corte", () => {
  it("dice la antigüedad de un corte viejo en lugar de Al día", () => {
    expect(estado({ synced_at: "2026-11-16T23:10:00Z" })).toEqual({ clave: "antiguo", dias: 37 });
    expect(estado({ synced_at: "2026-12-22T14:00:00Z" })).toEqual({ clave: "al-dia" });
    // 03:00 UTC del 24 siguen siendo las 22:00 del 23 en Lima.
    expect(diasDesdeElCorte("2026-12-24T03:00:00Z", new Date("2026-12-24T04:00:00Z"))).toBe(0);
  });

  it("un campo cerrado con su último día leído queda como corte final; si falta leerlo, no", () => {
    const fases = { strategy_phases: [{ end_date: "2026-11-19" }] };
    expect(estado({ synced_at: "2026-11-20T15:00:00Z", config: fases })).toEqual({ clave: "final" });
    expect(estado({ synced_at: "2026-11-16T23:10:00Z", config: fases })).toEqual({ clave: "antiguo", dias: 37 });
    expect(estado({ synced_at: "2026-11-16T23:10:00Z", acreditacion: { modo_trabajo: "cierre_campo" } })).toEqual({ clave: "final" });
  });

  it("una lectura fallida, una sin comprobar y los cambios mandan sobre Al día", () => {
    const hoy = "2026-12-23T18:00:00Z";
    expect(estado({ synced_at: hoy, ultima_actualizacion: { en: hoy, leyo: false, fuentes: [] } })).toEqual({ clave: "sin-lectura" });
    expect(estado({ synced_at: hoy, aviso_fuentes_vacias: { fuentes: [], conservadas: 5, mensaje: "x", tono: "atencion", modo: "incremental" } }).clave).toBe("sin-comprobar");
    expect(estado({ synced_at: hoy, cambios_del_corte: { filas: [{ clave: "no_aprobadas", respuestas: 25 }, { clave: "eliminadas", respuestas: 5 }, { clave: "nuevas", respuestas: 9 }] } }))
      .toEqual({ clave: "con-cambios", respuestas: 30 });
    expect(estado({ synced_at: hoy, cambios_del_corte: { filas: [{ clave: "nuevas", respuestas: 9 }] } })).toEqual({ clave: "al-dia" });
  });
});
