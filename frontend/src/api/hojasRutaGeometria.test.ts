import { describe, expect, it } from "vitest";
import { normalizarGeometriaHojasRuta } from "./hojasRuta";

const manz = [["150120001000010", 10, "00100", 3, [[0, 0, 100, 0, 100, 100, 0, 100, 0, 0]]]];

describe("normalizador de la geometría compacta: calles v1 y v2", () => {
  it("v1 (texto de versión, dos rangos): 2 troncal pasa a 3 y 1 avenida a 2; id y longitud se derivan", () => {
    const g = normalizarGeometriaHojasRuta({
      ok: true,
      version: "hojas_ruta_geometria/v1",
      ubigeo: "150120",
      manz,
      calles: [[2, "AV. JAVIER PRADO", [[0, 0, 300, 400]]], [1, "AV. AREQUIPA", [[0, 0, 0, 120]]]],
    });
    expect(g.versionCalles).toBe(1);
    expect(g.vias.map((v) => [v.rango, v.id, v.longitudM])).toEqual([[3, "150120-0", 500], [2, "150120-1", 120]]);
  });

  it("v2 (versión numérica, tres rangos): respeta rango, id y longitud del backend; nombre nulo queda vacío", () => {
    const g = normalizarGeometriaHojasRuta({
      ok: true,
      version: 2,
      ubigeo: "150120",
      manz,
      calles: [
        [3, "VIA EXPRESA", [[0, 0, 10, 0]], "e1", 2450.6],
        [2, "AV. AREQUIPA", [[0, 0, 10, 0]], "e2", 900],
        [1, null, [[0, 0, 10, 0]], "e3", 75],
        [9, "  JR. ICA ", [[0, 0, 10, 0]], 44, null],
      ],
      fuente: { calles: "inei_2017" },
    });
    expect(g.versionCalles).toBe(2);
    expect(g.fuenteCalles).toBe("inei_2017");
    expect(g.vias.map((v) => [v.rango, v.nombre, v.id, v.longitudM])).toEqual([
      [3, "VIA EXPRESA", "e1", 2451],
      [2, "AV. AREQUIPA", "e2", 900],
      [1, "", "e3", 75],
      [1, "JR. ICA", "44", 10],
    ]);
  });

  it("sin calles (distrito fuera de Lima y Callao) devuelve una lista vacía, no un error", () => {
    const g = normalizarGeometriaHojasRuta({ ok: true, version: 2, ubigeo: "040101", manz, calles: [] });
    expect(g.ok).toBe(true);
    expect(g.vias).toEqual([]);
    expect(g.fuenteCalles).toBeNull();
  });
});
