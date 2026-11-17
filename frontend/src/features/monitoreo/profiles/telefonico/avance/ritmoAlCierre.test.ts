import { describe, expect, it } from "vitest";
import { proyeccionAlCierre, proyeccionTotalAlCierre, ritmoAlCierre, topeComun, urgenciaDelRitmo, ventanaDeCampo } from "./ritmoAlCierre";

// El demo telefónico: campo del 9 al 19 de noviembre, corte el 16 por la tarde.
const FASES = [{ start_date: "2026-11-09", end_date: "2026-11-19" }];

describe("Avance › Cuotas: ritmo al cierre del campo", () => {
  it("cuenta los días del campo con el día del corte entero", () => {
    const ventana = ventanaDeCampo(FASES, "2026-11-16");
    expect(ventana).toMatchObject({ inicio: "2026-11-09", cierre: "2026-11-19", corte: "2026-11-16", diasTotales: 11, diasTranscurridos: 8, diasRestantes: 3 });
    expect(ventana?.esperadoPct).toBeCloseTo(72.73, 1);
  });

  it("toma el primer inicio y el último cierre de varias fases", () => {
    const ventana = ventanaDeCampo([{ start_date: "2026-11-12", end_date: "2026-11-19" }, { start_date: "2026-11-09", end_date: "2026-11-14" }], "2026-11-09");
    expect(ventana).toMatchObject({ inicio: "2026-11-09", cierre: "2026-11-19", diasTranscurridos: 1, diasRestantes: 10 });
  });

  it("sin fechas del campo o sin corte no hay ventana", () => {
    expect(ventanaDeCampo([], "2026-11-16")).toBeNull();
    expect(ventanaDeCampo([{ start_date: "", end_date: "" }], "2026-11-16")).toBeNull();
    expect(ventanaDeCampo(FASES, null)).toBeNull();
    expect(ventanaDeCampo([{ start_date: "2026-11-19", end_date: "2026-11-09" }], "2026-11-16")).toBeNull();
  });

  it("después del cierre no quedan días y el esperado no pasa de la meta", () => {
    const ventana = ventanaDeCampo(FASES, "2026-11-25");
    expect(ventana).toMatchObject({ diasRestantes: 0, diasTranscurridos: 11, esperadoPct: 100 });
    expect(ritmoAlCierre({ efectivas: 20, faltan: 5, diasConEnvios: 8, ventana })).toEqual({ estado: "cerrado" });
  });

  it("no alcanza cuando lo que falta por día supera lo que se lleva", () => {
    const ventana = ventanaDeCampo(FASES, "2026-11-16");
    // 32 de 100 en 7 días con envíos (4.6 por día); faltan 68 en 3 días (22.7 por día).
    const ritmo = ritmoAlCierre({ efectivas: 32, faltan: 68, diasConEnvios: 7, ventana });
    expect(ritmo.estado).toBe("no-alcanza");
    if (ritmo.estado === "no-alcanza") {
      expect(ritmo.necesario).toBeCloseTo(22.67, 1);
      expect(ritmo.actual).toBeCloseTo(4.57, 1);
    }
  });

  it("alcanza cuando lo que se lleva cubre lo que falta", () => {
    const ventana = ventanaDeCampo(FASES, "2026-11-16");
    expect(ritmoAlCierre({ efectivas: 70, faltan: 6, diasConEnvios: 7, ventana }).estado).toBe("alcanza");
    expect(ritmoAlCierre({ efectivas: 104, faltan: 0, diasConEnvios: 7, ventana })).toEqual({ estado: "cumplida" });
    expect(ritmoAlCierre({ efectivas: 10, faltan: null, diasConEnvios: 7, ventana })).toEqual({ estado: "sin-dato" });
    expect(ritmoAlCierre({ efectivas: 10, faltan: 4, diasConEnvios: 7, ventana: null })).toEqual({ estado: "sin-dato" });
  });

  it("la escala común deja la meta en el mismo punto y cabe la que la supera", () => {
    expect(topeComun([32, 104, null])).toBeCloseTo(110.24, 1);
    expect(topeComun([20, 40])).toBeCloseTo(106, 5);
  });
});

describe("Avance › Cuotas: urgencia y proyección al cierre (QA 2026-11-17)", () => {
  // El demo telefónico al 16/11: 7 días con envíos y 3 días hasta el 19/11.
  const ventana = ventanaDeCampo(FASES, "2026-11-16");
  const cuotas = [
    { nombre: "Lima", efectivas: 82, meta: 143 },
    { nombre: "Norte", efectivas: 44, meta: 90 },
    { nombre: "Sur", efectivas: 32, meta: 67 },
    { nombre: "Centro", efectivas: 52, meta: 50 },
    { nombre: "Oriente", efectivas: 16, meta: 50 },
  ].map((cuota) => {
    const ritmo = ritmoAlCierre({ efectivas: cuota.efectivas, faltan: Math.max(0, cuota.meta - cuota.efectivas), diasConEnvios: 7, ventana });
    return { ...cuota, ritmo, proyeccion: proyeccionAlCierre(cuota.efectivas, ritmo, ventana) };
  });

  it("ordena de la más atrasada a la cumplida", () => {
    const orden = [...cuotas].sort((a, b) => urgenciaDelRitmo(b.ritmo) - urgenciaDelRitmo(a.ritmo)).map((cuota) => cuota.nombre);
    expect(orden).toEqual(["Oriente", "Sur", "Norte", "Lima", "Centro"]);
  });

  it("al ritmo actual Lima llega a 117 de 143 y Oriente a 23 de 50", () => {
    const porNombre = new Map(cuotas.map((cuota) => [cuota.nombre, cuota]));
    expect(porNombre.get("Lima")?.proyeccion).toBe(117);
    expect(porNombre.get("Oriente")?.proyeccion).toBe(23);
    expect(porNombre.get("Centro")?.proyeccion).toBeNull();
  });

  it("el total suma por región sin compensar: lo que sobra en Centro no cubre a nadie", () => {
    // 117 + 63 + 46 + 50 (Centro, a su meta) + 23.
    expect(proyeccionTotalAlCierre(cuotas)).toBe(299);
    // Compensando, Centro aportaría 52 + su ritmo: el total no puede pasar de la suma de metas cumplidas.
    expect(proyeccionTotalAlCierre(cuotas)).toBeLessThan(cuotas.reduce((suma, cuota) => suma + (cuota.proyeccion ?? cuota.efectivas), 0));
  });

  it("sin ritmo actual la cuota es la más urgente; sin fechas del campo no hay proyección", () => {
    const parada = ritmoAlCierre({ efectivas: 0, faltan: 10, diasConEnvios: 7, ventana });
    expect(urgenciaDelRitmo(parada)).toBe(Number.POSITIVE_INFINITY);
    const sinFechas = ritmoAlCierre({ efectivas: 10, faltan: 5, diasConEnvios: 7, ventana: null });
    expect(proyeccionAlCierre(10, sinFechas, null)).toBeNull();
    expect(proyeccionTotalAlCierre([{ meta: 15, efectivas: 10, ritmo: sinFechas, proyeccion: null }])).toBeNull();
  });
});
