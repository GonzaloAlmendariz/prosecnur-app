import { describe, expect, it } from "vitest";

import { normalizarRevisionTelefonica, type CambiosSinEntregar } from "../../../api/materialTelefonicaCasos";
import { comprobacionesDeCasos } from "./modeloComprobaciones";
import { textoSinEntregar } from "./modeloSinEntregar";

const c = (parcial: Partial<CambiosSinEntregar>): CambiosSinEntregar => ({
  desde: "2026-12-20T10:00:00Z", total: 1, nuevos: 0, retirados: 0, retiradosConLlamadas: 0, otroOperador: 0, corregidos: 0, ...parcial,
});

describe("cambios sin entregar al equipo", () => {
  it("cuenta cada clase de cambio, con el número concordado", () => {
    expect(textoSinEntregar(c({ nuevos: 1 }))).toBe("1 caso nuevo");
    expect(textoSinEntregar(c({ nuevos: 3, retirados: 2, retiradosConLlamadas: 1, corregidos: 1 })))
      .toBe("3 casos nuevos, 2 retirados (1 con llamadas) y 1 con datos corregidos");
    expect(textoSinEntregar(c({ retirados: 1, retiradosConLlamadas: 1, otroOperador: 1200 })))
      .toBe("1 caso retirado (con llamadas) y 1,200 con otro operador");
    expect(textoSinEntregar(c({ total: 0 }))).toBe("");
  });

  it("Revisión lo pide solo si hay algo que entregar", () => {
    const bien = { disponible: true, causa: "", casos: 0, lista: [] };
    const filas = (sin_entregar: unknown) => comprobacionesDeCasos(normalizarRevisionTelefonica({
      disponible: true, total: 40, sin_telefono: bien, repetidos: bien, sin_entregar,
    }));
    // R escribe un `NULL` como `{}`: todavía no se entregó nada.
    expect(filas({}).some((f) => f.id === "sin-entregar")).toBe(false);
    expect(filas({ total: 0, nuevos: 0 }).some((f) => f.id === "sin-entregar")).toBe(false);
    expect(filas({ total: 2, nuevos: 2 }).find((f) => f.id === "sin-entregar")).toMatchObject({
      ok: false, seccion: "salida", pestana: "entrega", detalle: "2 casos nuevos desde la última entrega",
    });
  });
});
