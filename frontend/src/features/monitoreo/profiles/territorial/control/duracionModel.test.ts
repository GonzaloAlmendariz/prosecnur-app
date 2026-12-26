import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirDuracion, detalleDeCortas, estadoDe, fuenteDeDuracion, segundosDe, textoDeDuracion } from "./duracionModel";

/** Un formulario del corte de Validación con lo que la vista lee. */
function fila(extra: Record<string, unknown>) {
  return {
    response_id: "aaaaaaaa-0000",
    row_index: 1,
    advance_valid: true,
    source_effective: true,
    distrito: "SAN JUAN DE MIRAFLORES",
    advance_block_ump: "UMP 143",
    responsible_display: "P597 · Vargas Quispe Ana",
    pulso_code: "P597",
    submission_date_iso: "2026-06-13",
    submission_hour: "10:15am",
    duration_seconds: 900,
    duration_source_type: "start_end",
    duration_source: "start -> end",
    geo_estado: "geo_ok",
    ...extra,
  };
}

/** Dieciséis días de campo (13/06 a 28/06), un formulario normal por día, más los cortos y los que no cuentan. */
function corte() {
  const dias = Array.from({ length: 16 }, (_, indice) => fila({
    response_id: `dia${String(indice).padStart(5, "0")}`,
    submission_date_iso: `2026-06-${String(13 + indice).padStart(2, "0")}`,
  }));
  return {
    response_audit: [
      ...dias,
      fila({ response_id: "corta001-x", duration_seconds: 200, submission_date_iso: "2026-06-20", geo_estado: "geo_revision" }),
      fila({ response_id: "muycor01-x", duration_seconds: 90, submission_date_iso: "2026-06-20", responsible_display: "P824 · Revilla Ciriaco Marco", pulso_code: "P824" }),
      fila({ response_id: "muycor02-x", duration_seconds: 60, submission_date_iso: "2026-06-21", responsible_display: "P824 · Revilla Ciriaco Marco", pulso_code: "P824", geo_estado: "geo_sin_gps" }),
      // Cuenta pero sin duración.
      fila({ response_id: "sindur01-x", duration_seconds: null }),
      // No cuentan: fuera de la base de Señales.
      fila({ response_id: "rechazo1-x", advance_valid: false, duration_seconds: 30 }),
      fila({ response_id: "nofuente-x", source_effective: false, duration_seconds: 40 }),
    ],
  } as unknown as MonitoreoTerritorialDashboard;
}

describe("Control › Señales › Duración", () => {
  const modelo = construirDuracion(corte());

  it("usa la base de Señales: cuentan las válidas y efectivas; con duración, las de segundos mayores que cero", () => {
    expect(modelo.base).toBe(20);
    expect(modelo.fuera).toBe(2);
    expect(modelo.conDuracion).toBe(19);
    expect(modelo.sinDuracion).toBe(1);
  });

  it("los tres estados suman las que tienen duración, con su parte sobre esa base", () => {
    expect(modelo.categorias.map((c) => [c.rotulo, c.regla, c.casos])).toEqual([
      ["Normal", "5 min o más", 16],
      ["Corta", "2 a 5 min", 1],
      ["Muy corta", "Menos de 2 min", 2],
    ]);
    expect(modelo.categorias.reduce((suma, c) => suma + c.casos, 0)).toBe(modelo.conDuracion);
    expect(modelo.categorias[0].texto).toBe("16 (84.2 %)");
  });

  it("el ritmo cubre todo el campo, no los últimos 14 días, y declara su ventana", () => {
    expect(modelo.dias).toHaveLength(16);
    expect(modelo.dias[0].rotulo).toBe("13 jun");
    expect(modelo.ventana).toEqual({ desde: "13 jun", hasta: "28 jun", dias: 16 });
    const dia20 = modelo.dias.find((dia) => dia.fecha === "2026-06-20");
    expect(dia20).toMatchObject({ total: 3, normal: 1, corta: 1, muyCorta: 1, detalle: "1 corta y 1 muy corta" });
    expect(modelo.dias.reduce((suma, dia) => suma + dia.total, 0) + modelo.sinFecha).toBe(modelo.conDuracion);
  });

  it("los casos cortos: las muy cortas primero, con nombre y distrito legibles", () => {
    expect(modelo.casos.map((caso) => [caso.etiqueta, caso.rotuloDeEstado, caso.duracion])).toEqual([
      ["muycor02", "Muy corta", "1:00 min"],
      ["muycor01", "Muy corta", "1:30 min"],
      ["corta001", "Corta", "3:20 min"],
    ]);
    const [primero, , corta] = modelo.casos;
    expect(primero.aplicador).toBe("P824, Revilla Ciriaco Marco");
    expect(primero.distrito).toBe("San Juan de Miraflores");
    expect(primero.ump).toBe("143");
    expect(primero.gps).toBe("Sin GPS");
    expect(corta.gps).toBe("150 a 300 m");
  });

  it("por encuestador: una fila por código, las de más cortas arriba, y cuadra con el total", () => {
    expect(modelo.encuestadores.map((e) => [e.aplicador, e.conDuracion, e.normal, e.corta, e.muyCorta, e.ultimo])).toEqual([
      ["P824, Revilla Ciriaco Marco", 2, 0, 0, 2, "21 jun"],
      ["P597, Vargas Quispe Ana", 17, 16, 1, 0, "28 jun"],
    ]);
    expect(modelo.encuestadores[0].mediana).toBe(1.25);
    expect(modelo.encuestadores.reduce((suma, e) => suma + e.conDuracion, 0)).toBe(modelo.conDuracion);
  });

  it("concuerda en número", () => {
    expect(detalleDeCortas(0, 0)).toBe("");
    expect(detalleDeCortas(1, 0)).toBe("1 corta");
    expect(detalleDeCortas(26, 1)).toBe("26 cortas y 1 muy corta");
    expect(detalleDeCortas(0, 3)).toBe("3 muy cortas");
  });

  it("escribe la duración en minutos y segundos, y en horas desde una hora", () => {
    expect(textoDeDuracion(725)).toBe("12:05 min");
    expect(textoDeDuracion(4500)).toBe("1 h 15 min");
    expect(textoDeDuracion(7200)).toBe("2 h");
  });

  it("lee la fuente que declara el motor", () => {
    expect(fuenteDeDuracion([{ duration_source_type: "start_end", duration_source: "start -> end" }])).toEqual({ tipo: "inicio-fin", columnas: ["start", "end"] });
    expect(fuenteDeDuracion([{ duration_source_type: "duration_field", duration_source: "_duration" }])).toEqual({ tipo: "columna", columnas: ["_duration"] });
    expect(fuenteDeDuracion([{ duration_source_type: "missing", duration_source: "" }]).tipo).toBe("ninguna");
    expect(fuenteDeDuracion([]).tipo).toBe("desconocida");
  });

  it("sin respuestas no está disponible", () => {
    expect(construirDuracion(null).disponible).toBe(false);
  });

  // Revisión metodológica: el motor clasifica cualquier valor finito; un 0 o un negativo es muy corta.
  it("una duración de 0 o negativa cuenta como muy corta, como en Resumen y la Bandeja", () => {
    expect(segundosDe({ duration_seconds: 0 })).toBe(0);
    expect(segundosDe({ duration_seconds: -30 })).toBe(-30);
    expect(segundosDe({ duration_seconds: null })).toBeNull();
    expect(estadoDe(0)).toBe("muy-corta");
    expect(estadoDe(-30)).toBe("muy-corta");
  });
});

describe("Duración con los cortes del estudio", () => {
  it("clasifica con el umbral declarado y aparta el formulario abierto de estados, casos y mediana", () => {
    const reports = {
      response_audit: [
        fila({ response_id: "a", duration_seconds: 200 }),
        fila({ response_id: "b", duration_seconds: 400 }),
        fila({ response_id: "c", duration_seconds: 900 }),
        fila({ response_id: "d", duration_seconds: 20 * 3600 }),
      ],
    } as unknown as MonitoreoTerritorialDashboard;
    const modelo = construirDuracion(reports, { umbral: 420, muyCorta: 120, apartar: 7200 });
    expect(modelo.apartadas).toBe(1);
    expect(modelo.conDuracion).toBe(3);
    expect(modelo.sinDuracion).toBe(0);
    expect(modelo.mediana).toBeCloseTo(400 / 60, 5);
    expect(modelo.categorias.map((c) => [c.rotulo, c.regla, c.casos])).toEqual([
      ["Normal", "7 min o más", 1],
      ["Corta", "2 a 7 min", 2],
      ["Muy corta", "Menos de 2 min", 0],
    ]);
    expect(modelo.casos.map((caso) => caso.segundos)).toEqual([200, 400]);
  });
});
