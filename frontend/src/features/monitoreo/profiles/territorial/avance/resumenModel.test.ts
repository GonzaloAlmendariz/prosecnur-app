import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirResumen, distritosAtrasadosPrimero, estadoDeUmp, rotuloDeMotivo } from "./resumenModel";
import { CORTE_DE_RESUMEN as CORTE } from "./fixtures/corteDeResumen";

describe("Avance › Resumen", () => {
  const modelo = construirResumen(CORTE);

  it("una sola cifra con su base: cuentan frente a la meta", () => {
    expect(modelo).toMatchObject({ cuentan: 37, meta: 36, avance: "103 %", proporcion: 1 });
  });

  it("el embudo va de lo recibido a lo que cuenta y cuadra", () => {
    expect(modelo.embudo.map((paso) => [paso.clave, paso.valor])).toEqual([
      ["recibidas", 50], ["anuladas", 10], ["corte", 40], ["no-cuentan", 3], ["cuentan", 37], ["observacion", 5], ["sin-observacion", 32],
    ]);
    expect(modelo.descuadre).toBe(0);
  });

  it("el ritmo ordena los días y marca el cruce de la meta", () => {
    expect(modelo.ritmo.map((dia) => [dia.rotulo, dia.acumulado])).toEqual([["13/06", 14], ["14/06", 26], ["16/06", 37]]);
    expect(modelo.metaAlcanzada).toEqual({ fecha: "16/06", acumulado: 37, excedente: 1 });
    expect([modelo.primerRegistro, modelo.ultimoRegistro, modelo.diasConCampo]).toEqual(["13/06", "16/06", 3]);
  });

  // M14 del checklist de zonas (2026-11-15): cada caso contaba en todos sus motivos y el título decía "(N casos)"
  // sin decirlo. Ahora cuenta como la bandeja: una vez, por su motivo principal (el primero que publica el motor), y
  // la lista suma los casos con motivo.
  it("cuenta cada caso una vez, por su motivo principal, como la bandeja", () => {
    expect(modelo.motivos).toEqual([
      { clave: "gps_lejos", rotulo: "GPS a más de 300 m", casos: 2 },
      { clave: "gps_sin_gps", rotulo: "Sin GPS", casos: 1 },
    ]);
    expect(rotuloDeMotivo("duracion_corta")).toBe("Duración de 2 a 5 min");
  });

  it("sin las respuestas una a una no inventa el desglose", () => {
    expect(construirResumen({ ...CORTE, response_audit: [] }).motivos).toBeNull();
  });

  it("los distritos llevan su base, sus UMP por estado y el total declara lo que no tiene distrito", () => {
    const smp = modelo.distritos.find((fila) => fila.distrito === "San Martín de Porres")!;
    expect(smp).toMatchObject({ cuentan: 19, meta: 18, avance: "106 %", observacion: 3, noCuentan: 1 });
    expect(smp.umps).toEqual({ completas: 0, subsanadas: 0, pendientes: 1, sinIniciar: 0 });
    expect(modelo.total).toMatchObject({ cuentan: 37, meta: 36, noCuentan: 3, sinDistrito: 2, umps: 3 });
  });

  it("los distritos atrasados van primero: menor avance frente a su meta", () => {
    const filas = [
      { distrito: "Lima", cuentan: 28, meta: 56 },
      { distrito: "Miraflores", cuentan: 7, meta: 24 },
      { distrito: "Sin meta", cuentan: 3, meta: 0 },
      { distrito: "Santiago de Surco", cuentan: 24, meta: 80 },
    ];
    expect(distritosAtrasadosPrimero(filas).map((fila) => fila.distrito)).toEqual(["Miraflores", "Santiago de Surco", "Lima", "Sin meta"]);
    expect(filas[0].distrito).toBe("Lima");
  });

  // R4 (16 nov 2026): "2 sin distrito" suponía que al caso le faltaba el distrito; le falta una manzana de la muestra.
  it("las que no caen en un distrito se nombran por lo que les falta, según la hoja de ruta", () => {
    expect(modelo.total.rotuloSinDistrito).toBe("sin manzana de la muestra");
    const sinManzanas = construirResumen({ ...CORTE, route_quota_progress: undefined, route_blocks: [] } as MonitoreoTerritorialDashboard);
    expect(sinManzanas.total.rotuloSinDistrito).toBe("fuera de los distritos de la meta");
  });

  // R3 (16 nov 2026): una UMP sin ninguna encuesta se contaba "con celda pendiente" y la tira no separaba qué abrir
  // de qué cerrar.
  it("una UMP sin iniciar no se suma a las que tienen celda pendiente", () => {
    expect(estadoDeUmp("missing", 8)).toBe("sinIniciar");
    expect(estadoDeUmp("pending", 3)).toBe("pendientes");
    expect(estadoDeUmp("in_field", 2)).toBe("pendientes");
    expect(estadoDeUmp("subsanada", 0)).toBe("subsanadas");
    const progreso = CORTE.route_quota_progress!;
    const conSinIniciar = construirResumen({
      ...CORTE,
      route_quota_progress: {
        ...progreso,
        ump_groups: [...(progreso.ump_groups ?? []), { ump: "99", status: "missing", missing_total: 8, selected_id_manzana: progreso.blocks?.[0]?.id_manzana }],
      },
    } as MonitoreoTerritorialDashboard);
    expect(conSinIniciar.distritos.find((fila) => fila.distrito === "San Martín de Porres")!.umps).toEqual({ completas: 0, subsanadas: 0, pendientes: 1, sinIniciar: 1 });
    expect(conSinIniciar.total).toMatchObject({ umps: 4, umpsCompletas: 2, umpsEnCurso: 1, umpsSinIniciar: 1 });
  });

  it("sin avance no hay resumen", () => {
    expect(construirResumen(null).configurado).toBe(false);
  });
});
