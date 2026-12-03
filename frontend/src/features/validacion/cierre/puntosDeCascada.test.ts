import { describe, expect, it } from "vitest";
import type { LimpiezaSummary } from "../types";
import { puntosDeCascada } from "./modeloCierre";

// ADR 0157 (D4): al cerrar la encuesta, sus tablas de grupos que se repiten pierden los registros de los encuestados
// excluidos. Cifras de ACNUR PDM: 868 registros, 12 de encuestados excluidos y 3 sin encuesta.
function resumen(cambios: { enabled?: boolean; bloqueo?: string | null; finalized?: boolean; cascada?: unknown[] } = {}): LimpiezaSummary {
  return {
    artifacts: {
      finalized_at: cambios.finalized === false ? undefined : "2026-12-03T07:00:00Z",
      promocion: { enabled: cambios.enabled ?? true, bloqueo: cambios.bloqueo ?? null },
      cascada: cambios.cascada ?? [
        { tabla: "rep_servicios", nombre: "Servicios recibidos", n_antes: 868, n_despues: 856, n_quitados: 12, n_sin_encuesta: 3 },
      ],
      files: [],
    },
  } as unknown as LimpiezaSummary;
}

describe("la cascada del cierre en la lista para análisis (ADR 0157, D4)", () => {
  it("cada tabla dice cuántos registros salen y avisa los que no tienen encuesta", () => {
    const p = puntosDeCascada(resumen());
    expect(p.map((x) => [x.tono, x.titulo, x.detalle])).toEqual([
      ["ok", "Grupo que se repite \"Servicios recibidos\"", "Salen 12 registros de los encuestados excluidos; quedan 856 de 868."],
      ["aviso", "3 registros de \"Servicios recibidos\" sin encuesta", "Su llave no está en la encuesta: se conservan en la tabla y no se descuentan."],
    ]);
  });

  it("concuerda en singular y dice cuando no sale ninguno", () => {
    const uno = puntosDeCascada(resumen({ cascada: [{ tabla: "t", nombre: "T", n_antes: 5, n_despues: 4, n_quitados: 1, n_sin_encuesta: 1 }] }));
    expect(uno[0].detalle).toBe("Sale 1 registro de los encuestados excluidos; quedan 4 de 5.");
    expect(uno[1].titulo).toBe("1 registro de \"T\" sin encuesta");
    const cero = puntosDeCascada(resumen({ cascada: [{ tabla: "t", nombre: "T", n_antes: 5, n_despues: 5, n_quitados: 0, n_sin_encuesta: 0 }] }));
    expect(cero.map((x) => x.detalle)).toEqual(["No sale ningún registro: quedan 5."]);
  });

  it("sin base limpia vigente (reabierta, bloqueada o sin cerrar) no hay puntos de cascada", () => {
    expect(puntosDeCascada(resumen({ enabled: false }))).toEqual([]);
    expect(puntosDeCascada(resumen({ bloqueo: "Falta la llave de enlace" }))).toEqual([]);
    expect(puntosDeCascada(resumen({ finalized: false }))).toEqual([]);
    expect(puntosDeCascada(resumen({ cascada: [] }))).toEqual([]);
  });
});
