import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../api/client";
import { lecturaDelAvance } from "./navegacion/barraTerritorial";
import { tablaTerritorialDelCliente } from "./TerritorialOutputsPanel";

// M5 del checklist de zonas (2026-11-15): la hoja del cliente ponía Total 100 %
// con filas de 103 a 111 % y la cabecera en 107 %. D4: la misma fórmula en filas
// y total, sin techo, y "Faltan" sin compensar entre distritos.
function corte(distritos: Array<[string, number, number]>): MonitoreoTerritorialDashboard {
  const validas = distritos.reduce((suma, [, cuentan]) => suma + cuentan, 0);
  const meta = distritos.reduce((suma, [, , metaDistrito]) => suma + metaDistrito, 0);
  return {
    advance: {
      validas,
      meta,
      total_respuestas: validas,
      observacion: 0,
      no_validas: 0,
      district_progress: distritos.map(([distrito, cuentan, metaDistrito]) => ({ distrito, validas: cuentan, meta: metaDistrito, revision: 0, no_defendibles: 0 })),
      block_progress: [],
      daily: [],
    },
  } as unknown as MonitoreoTerritorialDashboard;
}

describe("hoja del cliente territorial", () => {
  it("150 de 100 y 50 de 100: el total dice 100 % y faltan 50", () => {
    const tabla = tablaTerritorialDelCliente(corte([["ATE", 150, 100], ["COMAS", 50, 100]]));
    expect(tabla?.filas.map((fila) => fila.celdas[4])).toEqual(["150.0 %", "50.0 %"]);
    expect(tabla?.total).toEqual(["Total", "200", "200", "50", "100.0 %"]);
  });

  it("con todos sobre la meta el total no se recorta a 100 % y cuadra con la cabecera", () => {
    const reports = corte([["ATE", 618, 600], ["COMAS", 665, 600]]);
    const tabla = tablaTerritorialDelCliente(reports);
    expect(tabla?.total?.[4]).toBe("106.9 %");
    expect(tabla?.total?.[4]).not.toBe("100.0 %");
    expect(tabla?.total?.[2]).toBe("1,283");
    const cabecera = lecturaDelAvance(reports);
    expect(cabecera).toEqual({ cuentan: 1283, meta: 1200 });
    expect(tabla?.total?.[3]).toBe("0");
  });

  it("la columna de lo que cuenta usa el vocabulario del modo", () => {
    const tabla = tablaTerritorialDelCliente(corte([["ATE", 10, 20]]));
    expect(tabla?.cabecera).toEqual(["Distrito", "Meta", "Cuentan para la meta", "Faltan", "Avance"]);
  });
});
