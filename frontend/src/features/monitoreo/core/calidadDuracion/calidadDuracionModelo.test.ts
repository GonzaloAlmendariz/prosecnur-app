import { describe, expect, it } from "vitest";

import type { MonitoreoReportBlock } from "../../../../api/monitoreo";
import { construirCalidadDuracion, corteEnTexto, duracionDeCaso, fechaDelEnvio, seccionesDelCaso } from "./calidadDuracionModelo";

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

// Con auditoría: la forma que publica el motor cuando alguna efectiva trae audit.csv (test-auditoria-duracion.R).
const CON_AUDITORIA = [
  bloque("calidad_duracion_resumen", [{
    Efectivas: 4, "Con duración": 4, "Sin duración": 0, Normales: 2, Cortas: 1, "Muy cortas": 0, Apartadas: 1,
    "Con auditoría": 2, "Con auditoría en escala": 2, "Recuperadas por auditoría": 1, "Auditoría ilegible": 1,
    "Umbral segundos": 300, "Muy corta segundos": 120, "Apartar desde segundos": 7200,
  }]),
  bloque("calidad_duracion_cortas", [{
    Caso: "C2", Responsable: "enc07", Fecha: "2026-12-04", "Duración segundos": 180, Clase: "corta", Origen: "Auditoría",
    "Inicio y fin segundos": 200, "Pausas segundos": 0, Pausas: 0,
    Secciones: '[{"s":"datos","t":30},{"s":"opinion","l":"Opinión","t":120},{"s":"","t":5}]', "Response ID": "u-2",
  }]),
  bloque("calidad_duracion_secciones", [
    { "Sección": "datos", Encuestas: 2, "Mediana minutos": 0.75, "P25 minutos": 0.62, "P75 minutos": 0.88, "% del tiempo": 25 },
    { "Sección": "Opinión", Encuestas: 2, "Mediana minutos": 2.25, "P25 minutos": 2.12, "P75 minutos": 2.38, "% del tiempo": 75 },
  ], "Solo efectivas con auditoría y en escala."),
  bloque("calidad_duracion_responsable", [
    { Responsable: "enc07", "Con duración": 3, "Menos del umbral": 1, "Muy cortas": 0, "% menos del umbral": 33.3, "Mediana minutos": 7, Apartadas: 1, "Con auditoría": 2, Recuperadas: 1, Minutos: "3.0:a;7.0:r;9.0" },
  ]),
  bloque("calidad_duracion_secciones_responsable", [
    { Responsable: "enc07", "Sección": "datos", Encuestas: 2, "Mediana minutos": 0.75 },
    { Responsable: "enc07", "Sección": "Opinión", Encuestas: 2, "Mediana minutos": 2.25 },
  ]),
  bloque("calidad_duracion_recuperadas", [{
    Caso: "C1", Responsable: "enc07", Fecha: "2026-12-04", "Duración segundos": 420, Clase: "normal", Origen: "Auditoría",
    "Inicio y fin segundos": 11034, "Pausas segundos": 10800, Pausas: 1, Secciones: "", "Response ID": "u-1",
  }]),
];

describe("construirCalidadDuracion con auditoría", () => {
  it("lee el origen, las pausas y las secciones de cada caso", () => {
    const modelo = construirCalidadDuracion(CON_AUDITORIA);
    expect(modelo).toMatchObject({ conAuditoria: 2, conAuditoriaEnEscala: 2, recuperadas: 1, auditoriaIlegible: 1 });
    expect(modelo.casosCortos[0]).toMatchObject({ origen: "auditoria", inicioFinSegundos: 200, pausas: 0 });
    expect(modelo.casosCortos[0].secciones).toEqual([
      { seccion: "datos", segundos: 30 }, { seccion: "Opinión", segundos: 120 }, { seccion: "Fuera de toda sección", segundos: 5 },
    ]);
    expect(modelo.secciones.map((fila) => fila.seccion)).toEqual(["datos", "Opinión"]);
    expect(modelo.seccionesPorResponsable.enc07.map((fila) => fila.medianaMinutos)).toEqual([0.75, 2.25]);
    expect(modelo.responsables[0].minutos).toEqual([3, 7, 9]);
    // Sin clase (un corte anterior) el punto va como resto.
    expect(modelo.responsables[0].clasesDePunto).toEqual(["alerta", "resto", "resto"]);
    expect(modelo.casosRecuperados[0]).toMatchObject({ caso: "C1", segundos: 420, inicioFinSegundos: 11034, pausasSegundos: 10800 });
  });

  it("sin auditoría los campos nuevos quedan en cero y vacíos", () => {
    const modelo = construirCalidadDuracion(BLOQUES);
    expect(modelo).toMatchObject({ conAuditoria: 0, recuperadas: 0, secciones: [], casosRecuperados: [] });
    expect(modelo.casosCortos[0].origen).toBe("");
  });

  it("un JSON de secciones roto no rompe el caso", () => {
    expect(seccionesDelCaso("[{")).toEqual([]);
    expect(seccionesDelCaso("")).toEqual([]);
    expect(seccionesDelCaso('{"s":"x"}')).toEqual([]);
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

describe("fechaDelEnvio", () => {
  it("escribe la fecha ISO como el resto de Monitoreo", () => {
    expect(fechaDelEnvio("2026-11-09")).toBe("09/11");
    expect(fechaDelEnvio("2026-11-09", true)).toBe("09/11/2026");
    expect(fechaDelEnvio("2026-11-09 14:05:00")).toBe("09/11 14:05");
    expect(fechaDelEnvio("ayer")).toBe("ayer");
  });
});
