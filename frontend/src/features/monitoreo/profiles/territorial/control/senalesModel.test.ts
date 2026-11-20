import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirSenales } from "./senalesModel";

const fila = (distrito: string, geo: string, distancia: number | null, segundos: number | null) => ({
  distrito, geo_estado: geo, distance_m: distancia, duration_seconds: segundos,
});

const CORTE = {
  response_audit: [
    fila("SAN MARTIN DE PORRES", "geo_ok", 10, 800),
    fila("SAN MARTIN DE PORRES", "geo_cerca", 120, 90),
    fila("SAN MARTIN DE PORRES", "geo_revision", 220, 200),
    fila("ATE", "geo_no_defendible", 628, 895),
    fila("ATE", "geo_sin_gps", null, null),
    fila("ATE", "geo_sin_cruce", 40, 600),
    fila("", "geo_ok", 5, 700),
  ],
} as unknown as MonitoreoTerritorialDashboard;

describe("Control › Señales", () => {
  const modelo = construirSenales(CORTE);

  it("la distancia sólo cuenta los casos con GPS cruzable y marca los tramos de 150 y 300 m", () => {
    expect(modelo.distancia.base).toBe(5);
    expect(modelo.distancia.mediana).toBe(120);
    const conCasos = modelo.distancia.tramos.filter((tramo) => tramo.casos).map((tramo) => [tramo.rotulo, tramo.casos]);
    expect(conCasos).toEqual([["Menos de 25 m", 2], ["100 a 150 m", 1], ["200 a 300 m", 1], ["500 a 1,000 m", 1]]);
    expect(modelo.distancia.tramos.find((tramo) => tramo.desde === 150)?.marca).toBe("revision");
    expect(modelo.distancia.tramos.find((tramo) => tramo.desde === 300)?.marca).toBe("lejos");
  });

  it("la duración va en minutos con los cortes de 2 y 5", () => {
    expect(modelo.duracion.base).toBe(6);
    expect(modelo.duracion.tramos[0]).toMatchObject({ rotulo: "Menos de 2 min", casos: 1, marca: "muy-corta" });
    expect(modelo.duracion.tramos[1]).toMatchObject({ rotulo: "2 a 5 min", casos: 1, marca: "corta" });
  });

  it("las duraciones largas se muestran como dato neutro, sin marca de alerta", () => {
    const largos = modelo.duracion.tramos.filter((tramo) => tramo.desde >= 5);
    expect(largos.every((tramo) => tramo.marca === undefined)).toBe(true);
  });

  it("la matriz por distrito separa cada señal y declara los casos sin distrito", () => {
    expect(modelo.distritos.map((item) => item.distrito)).toEqual(["Ate", "San Martín de Porres"]);
    expect(modelo.distritos[1]).toMatchObject({ casos: 3, enManzana: 1, hasta150: 1, de150a300: 1, corta: 1, muyCorta: 1 });
    expect(modelo.distritos[0]).toMatchObject({ casos: 3, mas300: 1, sinGps: 1, sinCruce: 1 });
    expect(modelo.total.casos).toBe(6);
    expect(modelo.sinDistrito).toBe(1);
  });

  it("todas las señales usan la base del motor: los rechazos y los no válidos quedan fuera", () => {
    const fila = (extra: Record<string, unknown>) => ({ geo_estado: "geo_ok", distance_m: 10, ...extra });
    const reports = {
      response_audit: [
        fila({ distrito: "", source_effective: false, advance_valid: false, duration_seconds: 60 }), // A: rechazo
        fila({ distrito: "ATE", advance_valid: false, duration_seconds: 90 }), // B: no válido
        fila({ distrito: "ATE", advance_valid: true, source_effective: true, duration_seconds: 200 }), // C
        fila({ distrito: "", advance_valid: true, duration_seconds: 100 }), // D: cuenta, sin distrito
      ],
    } as unknown as MonitoreoTerritorialDashboard;
    const m = construirSenales(reports);
    expect(m.duracion.base).toBe(2);
    expect(m.total.casos).toBe(1);
    expect(m.sinDistrito).toBe(1);
    expect(m.fuera).toBe(2);
    expect(m.disponible).toBe(true);
    const nadie = construirSenales({ response_audit: [fila({ advance_valid: false, duration_seconds: 50 })] } as unknown as MonitoreoTerritorialDashboard);
    expect(nadie.duracion.base).toBe(0);
    expect(nadie.duracion.mediana).toBeNull();
    expect(nadie.disponible).toBe(true);
  });

  it("sin respuestas una a una no hay señales", () => {
    expect(construirSenales({ response_audit: [] } as unknown as MonitoreoTerritorialDashboard).disponible).toBe(false);
  });
  it("el histograma mide a la manzana de su UMP, como el motor: no se contradice con la matriz", () => {
    const lejos = (distrito: string, cercana: number, propia: number, codigo: string, nombre: string) => ({
      distrito, geo_estado: "geo_no_defendible", distance_m: cercana, own_block_distance_m: propia,
      own_block_distance_source: "own_block", pulso_code: codigo, enumerator_assigned: nombre, duration_seconds: 900,
    });
    const reports = {
      response_audit: [
        lejos("MIRAFLORES", 36, 674, "P112", "Andres Ochoa"),
        lejos("MIRAFLORES", 289, 1123, "P105", "Patricia Flores"),
        lejos("ATE", 84, 1011, "P105", "Patricia Flores"),
        { distrito: "ATE", geo_estado: "geo_ok", distance_m: 0, own_block_distance_m: 0, pulso_code: "P101", enumerator_assigned: "Rosa Diaz", duration_seconds: 200 },
      ],
    } as unknown as MonitoreoTerritorialDashboard;
    const conLejos = construirSenales(reports);
    const masDe300 = conLejos.distancia.tramos.filter((tramo) => tramo.desde >= 300).reduce((suma, tramo) => suma + tramo.casos, 0);
    expect(masDe300).toBe(conLejos.total.mas300);
    expect(masDe300).toBe(3);
    expect(conLejos.encuestadores.map((item) => [item.codigo, item.nombre, item.mas300])).toEqual([
      ["P105", "Patricia Flores", 2],
      ["P112", "Andres Ochoa", 1],
      ["P101", "Rosa Diaz", 0],
    ]);
    expect(conLejos.encuestadores[2]).toMatchObject({ casos: 1, enManzana: 1, corta: 1 });
  });
});

describe("construirSenales con los cortes del estudio", () => {
  it("las apartadas salen de la escala y de la mediana, y el umbral entra como tramo", () => {
    const reports = {
      response_audit: [
        fila("ATE", "geo_ok", 10, 200),
        fila("ATE", "geo_ok", 10, 400),
        fila("ATE", "geo_ok", 10, 900),
        fila("ATE", "geo_ok", 10, 20 * 3600), // formulario abierto 20 h
      ],
    } as unknown as MonitoreoTerritorialDashboard;
    const m = construirSenales(reports, { umbral: 420, muyCorta: 120, apartar: 7200 });
    expect(m.duracion.base).toBe(3);
    expect(m.duracion.mediana).toBeCloseTo(400 / 60, 5);
    expect(m.duracion.tramos.map((tramo) => tramo.desde)).toContain(7);
    expect(m.duracion.tramos.some((tramo) => tramo.desde >= 120)).toBe(false);
    expect(m.duracion.tramos.find((tramo) => tramo.desde === 5)?.marca).toBe("corta");
    expect(m.duracion.tramos.find((tramo) => tramo.desde === 7)?.marca).toBeUndefined();
    expect(m.cortes.umbral).toBe(420);
  });
});
