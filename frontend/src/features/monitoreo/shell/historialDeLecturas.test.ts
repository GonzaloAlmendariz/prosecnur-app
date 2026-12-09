import { describe, expect, it } from "vitest";
import type { LecturaDelCampo } from "../../../api/monitoreoLecturas";
import { haceCuanto, lecturasConCambio, leerPorRevisar, novedadesAlAbrir, textoDelCambio } from "./historialDeLecturas";

const l = (leidaEn: string, cuentan: number, porRevisar: number | null = null, modo = "telefonico"): LecturaDelCampo =>
  ({ id: leidaEn, leidaEn, modo, corte: "", cuentan, meta: 400, porRevisar });

describe("historial de lecturas", () => {
  it("cada lectura dice cuánto movió frente a la anterior del mismo modo", () => {
    const lista = lecturasConCambio([l("2026-12-09T10:00:00Z", 238, 12), l("2026-12-08T10:00:00Z", 5, 1, "aulas"), l("2026-12-07T10:00:00Z", 226, 15)]);
    expect(lista.map((x) => x.cambio)).toEqual([12, null, null]);
    expect(lista[0].cambioPorRevisar).toBe(-3);
    expect(textoDelCambio(12)).toBe("+12");
    expect(textoDelCambio(-3)).toBe("−3");
    expect(textoDelCambio(0)).toBe("sin cambio");
  });

  it("Control como número solo si la píldora es un conteo", () => {
    expect(leerPorRevisar("50")).toBe(50);
    expect(leerPorRevisar("1,203")).toBe(1203);
    expect(leerPorRevisar({ valor: "62 %", base: "498/800" })).toBeNull();
    expect(leerPorRevisar(undefined)).toBeNull();
  });

  it("al abrir cuenta la última lectura y pide actualizar si pasaron dos días o más", () => {
    const ahora = new Date("2026-12-09T15:00:00Z").getTime();
    const reciente = novedadesAlAbrir([l("2026-12-09T13:00:00Z", 238, 12), l("2026-12-08T10:00:00Z", 226, 15)], "telefonico", ahora);
    expect(reciente?.mensaje).toBe("Última lectura hoy");
    expect(reciente?.detalle).toBe("Avance: 238 de 400, +12 frente a la anterior. Control: 12 por revisar (−3).");
    const vieja = novedadesAlAbrir([l("2026-12-05T13:00:00Z", 238)], "telefonico", ahora);
    expect(vieja?.detalle).toContain("no se leen desde hace 4 días");
    expect(novedadesAlAbrir([l("2026-12-05T13:00:00Z", 238)], "aulas", ahora)).toBeNull();
    expect(haceCuanto("2026-12-08T20:00:00Z", ahora)).toBe("ayer");
  });
});
