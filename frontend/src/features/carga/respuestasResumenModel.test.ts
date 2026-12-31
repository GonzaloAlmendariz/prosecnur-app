import { describe, expect, it } from "vitest";
import type { DataPreview } from "./RespuestasResumen";
import { baseLeidaConFormulario, gruposDeAjustes, lecturaDeCompatibilidad, tipoLegible } from "./respuestasResumenModel";

type Normalizacion = NonNullable<DataPreview["normalizacion"]>;
const normalizacion = (n: Partial<Record<keyof Normalizacion, unknown>>) => ({ applied: true, aliases: 0, select_multiple: 0, dropped_columns: 0, ...n }) as Normalizacion;

describe("cómo calza la base con el formulario", () => {
  it("da las cifras y no nombra faltantes cuando no falta ninguna", () => {
    expect(lecturaDeCompatibilidad({
      applied: true, ok: true, expected_columns: 118, matched_columns: 118,
      missing_columns: [], extra_columns: [], n_extra: 20,
    })).toEqual({ ok: true, preguntas: { leidas: 118, total: 118 }, ajenas: 20, faltantes: null });
    expect(lecturaDeCompatibilidad({ applied: false, ok: null, matched_columns: 0, missing_columns: [], extra_columns: [] })).toBeNull();
  });

  it("una base limpia cuenta como leída con su formulario y ofrece su descarga", () => {
    const compatibilidad = { applied: true, ok: true, status: "ok", message: "", matched_columns: 10, missing_columns: [], extra_columns: [] };
    const sinAjustes = normalizacion({ applied: false });
    expect(baseLeidaConFormulario({ compatibilidad, normalizacion: sinAjustes })).toBe(true);
    expect(baseLeidaConFormulario({ compatibilidad: { ...compatibilidad, applied: false }, normalizacion: sinAjustes })).toBe(false);
  });

  it("nombra las que faltan, hasta seis, y cuenta el resto", () => {
    const faltan = (n: number) => lecturaDeCompatibilidad({
      applied: true, ok: false, expected_columns: 10, matched_columns: 10 - n,
      missing_columns: Array.from({ length: n }, (_, i) => `q${i + 1}`), extra_columns: ["x"],
    })?.faltantes;
    expect(faltan(1)).toBe("Falta 1 pregunta del formulario: q1");
    expect(faltan(8)).toBe("Faltan 8 preguntas del formulario: q1, q2, q3, q4, q5, q6 y 2 más");
  });

  // El backend manda "p3" y no ["p3"]: la tarjeta de respuestas se caía al pedirle una lista.
  it("una sola columna faltante se nombra aunque llegue como texto", () => {
    const r = lecturaDeCompatibilidad({
      applied: true, ok: false, expected_columns: 64, matched_columns: 63,
      missing_columns: "p3", extra_columns: [], n_missing: 1, n_extra: 0,
    });
    expect(r?.ok).toBe(false);
    expect(r?.faltantes).toBe("Falta 1 pregunta del formulario: p3");
  });
});

describe("ajustes al leer la base", () => {
  it("los agrupa por tipo y omite los tipos sin ajustes", () => {
    expect(gruposDeAjustes(normalizacion({
      alias_columns: { incidencias: "incidencias_001" },
      select_multiple_columns: { p6: ["p6/1", "p6/2"], p7: "p7/1" },
    }))).toEqual([
      { id: "nombres", titulo: "Nombres de columna ajustados", filas: [{ variable: "incidencias", detalle: "incidencias_001 en el archivo" }] },
      {
        id: "multiples",
        titulo: "Preguntas de selección múltiple reunidas",
        filas: [{ variable: "p6", detalle: "p6/1, p6/2" }, { variable: "p7", detalle: "p7/1" }],
      },
    ]);
    expect(gruposDeAjustes(null)).toEqual([]);
  });

  it("no recorre letra por letra un mapa que llega sin nombres", () => {
    expect(gruposDeAjustes(normalizacion({ alias_columns: "incidencias_001" }))).toEqual([]);
    expect(gruposDeAjustes(normalizacion({ alias_columns: ["incidencias_001"] }))).toEqual([]);
  });
});

describe("tipo de una columna", () => {
  it("se dice en palabras y uno desconocido se deja como llega", () => {
    expect(tipoLegible("character")).toBe("texto");
    expect(tipoLegible("haven_labelled")).toBe("haven_labelled");
  });
});
