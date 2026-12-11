import { describe, expect, it } from "vitest";
import { estadoDelModo, insigniasDelModo, lecturaDelAvance } from "./barraTerritorial";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";

describe("insignia de Avance territorial", () => {
  it("lleva su base: los casos que cuentan sobre la meta de Avance", () => {
    const reports = { advance: { validas: 1295, meta: 1200 } } as unknown as MonitoreoTerritorialDashboard;
    const insignias = insigniasDelModo(lecturaDelAvance(reports), 253);
    expect(insignias.control).toBe("253");
    expect(insignias.avance).toEqual({
      valor: "107.9 %",
      base: "1,295/1,200",
      lectura: "1,295 casos que cuentan de una meta de 1,200",
    });
  });

  it("sin meta no publica avance", () => {
    expect(insigniasDelModo(lecturaDelAvance(null), null)).toEqual({});
  });
});

describe("píldora de estado territorial", () => {
  const base = { actualizando: false, cargando: false, hayEstado: true, pendienteDeRecalcular: false, error: "" };

  it("un corte desactualizado no se anuncia Al día: es el mismo estado que bloquea Salidas", () => {
    expect(estadoDelModo({ ...base, generationStatus: "stale" })).toMatchObject({ clave: "preparando", porRecalcular: true });
    expect(estadoDelModo({ ...base, generationStatus: "partial" })).toMatchObject({ clave: "fallo" });
  });

  it("con el corte completo, Al día", () => {
    expect(estadoDelModo({ ...base, generationStatus: "complete" })).toEqual({ clave: "al-dia" });
  });
});
