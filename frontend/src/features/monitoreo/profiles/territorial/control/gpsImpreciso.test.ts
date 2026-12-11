import { describe, expect, it } from "vitest";
import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { construirSenales } from "./senalesModel";
import { textoDeDistanciaDeFormulario, tramoDeDistancia } from "./recorridoModel";

// GPS impreciso (Gonzalo, 2026-12-11): a 220 m de su manzana con 400 m de
// precisión declarada. El motor lo marca `geo_impreciso`; no es fuera de zona
// ni Sin GPS.
describe("GPS impreciso", () => {
  it("Señales lo cuenta en su propia columna, no en Sin GPS ni en 150 a 300 m", () => {
    const corte = {
      response_audit: [
        { distrito: "ATE", geo_estado: "geo_impreciso", distance_m: 220, duration_seconds: 900 },
        { distrito: "ATE", geo_estado: "geo_revision", distance_m: 220, duration_seconds: 900 },
      ],
    } as unknown as MonitoreoTerritorialDashboard;
    const total = construirSenales(corte).total;
    expect(total).toMatchObject({ impreciso: 1, de150a300: 1, sinGps: 0 });
  });

  it("Recorrido le da su tramo y lo dice junto a la distancia", () => {
    expect(tramoDeDistancia(220, true, true)).toBe("impreciso");
    expect(tramoDeDistancia(220, true)).toBe("revision");
    expect(tramoDeDistancia(null, false, true)).toBe("sin-gps");
    expect(textoDeDistanciaDeFormulario({ distanciaM: 220, tramo: "impreciso" })).toBe("220 m de su manzana, GPS impreciso");
  });
});
