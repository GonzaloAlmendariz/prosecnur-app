import { describe, expect, it } from "vitest";

import type { MonitoreoReportBlock } from "../../../../api/monitoreo";
import { construirCalidadDuracion, corteEnTexto, duracionDeCaso } from "./calidadDuracionModelo";

const bloque = (id: string, rows: Array<Record<string, unknown>>, note = ""): MonitoreoReportBlock => ({
  id, title: id, columns: Object.keys(rows[0] ?? {}), rows: rows as MonitoreoReportBlock["rows"], note,
});

// La forma que publica `monitoreo_calidad_duracion.R` para 8 efectivas con umbral de 7 min.
const BLOQUES = [
  bloque("calidad_duracion_resumen", [{
    Efectivas: 8, "Con duración": 7, "Sin duración": 1, Normales: 3, Cortas: 2, "Muy cortas": 1, Apartadas: 1,
    "Umbral segundos": 420, "Muy corta segundos": 120, "Apartar desde segundos": 7200,
    "Mediana minutos": 7.08, "P25 minutos": 3.75, "P75 minutos": 13.75,
  }]),
  bloque("calidad_duracion_distribucion", [
    { "Desde minutos": 0, "Hasta minutos": 1, Casos: 1, Clase: "muy_corta" },
    { "Desde minutos": 3, "Hasta minutos": 4, Casos: 2, Clase: "corta" },
  ]),
  bloque("calidad_duracion_responsable", [
    { Responsable: "Ana", "Con duración": 4, "Menos del umbral": 2, "Muy cortas": 1, "% menos del umbral": 50, "Mediana minutos": 3.75, Apartadas: 1 },
    { Responsable: "Luis", "Con duración": 3, "Menos del umbral": 1, "Muy cortas": 0, "% menos del umbral": 33.3, "Mediana minutos": null, Apartadas: 0 },
  ]),
  bloque("calidad_duracion_cortas", [
    { Caso: "C1", Responsable: "Ana", Fecha: "2026-11-19", "Duración segundos": 60, Clase: "muy_corta", "Response ID": "r1" },
    { Caso: "C2", Responsable: "Ana", Fecha: "2026-11-19", "Duración segundos": 200, Clase: "corta", "Response ID": "r2" },
  ], "Se listan las 2000 más cortas de 2400."),
  bloque("calidad_duracion_apartadas", [
    { Caso: "C7", Responsable: "Ana", Fecha: "2026-11-18", "Duración segundos": 72000, Clase: "apartada", "Response ID": "r7" },
  ]),
];

describe("construirCalidadDuracion", () => {
  it("lee los cortes y las cifras del motor sin recalcularlas", () => {
    const modelo = construirCalidadDuracion(BLOQUES);
    expect(modelo.publicado).toBe(true);
    expect(modelo.umbralSegundos).toBe(420);
    expect(modelo.menosDelUmbral).toBe(3);
    expect(modelo.apartadas).toBe(1);
    expect(modelo.medianaMinutos).toBe(7.08);
    expect(modelo.responsables[1].medianaMinutos).toBeNull();
    expect(modelo.casosCortos.map((caso) => caso.clase)).toEqual(["muy_corta", "corta"]);
    expect(modelo.casosApartados[0]).toMatchObject({ caso: "C7", segundos: 72000, clase: "apartada" });
    expect(modelo.notaCortos).toContain("2000");
  });

  it("sin bloques no se publica y las cifras quedan en cero", () => {
    const modelo = construirCalidadDuracion(undefined);
    expect(modelo.publicado).toBe(false);
    expect(modelo.efectivas).toBe(0);
    expect(modelo.casosCortos).toEqual([]);
    expect(modelo.umbralSegundos).toBe(300);
  });
});

describe("textos de duración", () => {
  it("dice la duración de un caso y el corte como se declara", () => {
    expect(duracionDeCaso(245)).toBe("4 min 05 s");
    expect(duracionDeCaso(45)).toBe("45 s");
    expect(duracionDeCaso(72000)).toBe("20 h");
    expect(duracionDeCaso(4320)).toBe("1 h 12 min");
    expect(corteEnTexto(300)).toBe("5 min");
    expect(corteEnTexto(7200)).toBe("2 h");
    expect(corteEnTexto(90)).toBe("1 min 30 s");
  });
});
