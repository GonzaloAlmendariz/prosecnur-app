import { describe, expect, it } from "vitest";
import type { CargaReviewPayload } from "../../../../api/client";
import { comprobacionesDeRevision, type EntradaDeRevision } from "./comprobacionesModel";
import { centroConforme, resumenConforme } from "./revisionConformeModel";

function revision(cambios: Partial<CargaReviewPayload> = {}): CargaReviewPayload {
  return {
    ok: true,
    base_nombre: null,
    compatibility: { applied: true, ok: true, status: "ok", missing_columns: [], extra_columns: [], matched_columns: 33, expected_columns: 33, n_missing: 0, n_extra: 0, message: "" },
    choice_mapping: { status: "ok", pending: false, applied: false, requires_confirmation: false, n_questions: 0, maps: [] },
    reconciliation: { extra: [], n_extra: 0, n_incluidas: 0, n_excluidas: 0, n_pendientes: 0, reviewed: true },
    propias: { puede_declarar: true, extra: [], n_extra: 0, n_declaradas: 0, n_por_incorporar: 0 },
    procedencia: null,
    orden_editor: null,
    fuentes: null,
    opciones_sin_leer: null,
    codigos_fuera: { n: 0, preguntas: [] },
    ready: true,
    ...cambios,
  };
}

function caso(cambios: Partial<EntradaDeRevision> = {}) {
  const entrada: EntradaDeRevision = {
    revision: revision(),
    leyendo: false,
    tieneFormulario: true,
    tieneRespuestas: true,
    mapeoPendiente: false,
    filas: 1283,
    conUniverso: true,
    conOrigenExterno: true,
    ...cambios,
  };
  return resumenConforme({
    lista: comprobacionesDeRevision(entrada),
    revision: entrada.revision,
    leyendo: entrada.leyendo,
    conInsumos: entrada.tieneFormulario && entrada.tieneRespuestas,
    filas: entrada.filas,
  });
}

describe("Revisión conforme (C-12)", () => {
  it("todo conforme: una ficha con lo comprobado y sus cifras, sin el formulario ni las declaraciones", () => {
    expect(caso()).toEqual({
      tipo: "conforme",
      filas: [
        { clave: "respuestas", titulo: "Respuestas", detalle: "1,283 filas" },
        { clave: "columnas", titulo: "Preguntas con su columna", detalle: "33 de 33" },
        { clave: "extra", titulo: "Columnas fuera del formulario", detalle: "Ninguna" },
        { clave: "codigos", titulo: "Códigos de las opciones", detalle: "Coinciden con su lista" },
      ],
    });
  });

  it("con 0 filas no hay buena noticia: la ficha no se arma", () => {
    expect(caso({ filas: 0 })).toEqual({ tipo: "sin-filas" });
  });

  it("sin el conteo de filas la ficha se sostiene en las preguntas contadas; sin ninguna cifra, no hay ficha", () => {
    const sinFilas = caso({ filas: null });
    expect(sinFilas?.tipo).toBe("conforme");
    expect(sinFilas && sinFilas.tipo === "conforme" ? sinFilas.filas[0] : null)
      .toEqual({ clave: "respuestas", titulo: "Respuestas", detalle: "Cargadas" });
    const sinNada = revision({ compatibility: { applied: false, ok: true, status: "ok", missing_columns: [], extra_columns: [], matched_columns: 0, expected_columns: 0, n_missing: 0, n_extra: 0, message: "" } });
    expect(caso({ filas: null, revision: sinNada })).toEqual({ tipo: "sin-cifras" });
  });

  it("con algo por decidir, leyendo, sin revisión o sin insumos no hay estado conforme", () => {
    expect(caso({ mapeoPendiente: true })).toBeNull();
    expect(caso({
      revision: revision({ propias: { puede_declarar: true, extra: [], n_extra: 1, n_declaradas: 0, n_por_incorporar: 1 } }),
    })).toBeNull();
    expect(caso({ leyendo: true })).toBeNull();
    expect(caso({ revision: null })).toBeNull();
    expect(caso({ tieneRespuestas: false })).toBeNull();
  });

  it("las comprobaciones sin detalle propio dejan el estado conforme; las que lo tienen abren su detalle", () => {
    const r = revision();
    expect(centroConforme(null, r)).toBe(true);
    expect(centroConforme("respuestas", r)).toBe(true);
    expect(centroConforme("codigos", r)).toBe(true);
    expect(centroConforme("extra", r)).toBe(true);
    expect(centroConforme("universo", r)).toBe(false);
    expect(centroConforme("fuentes", r)).toBe(false);
    const decididas = revision({ propias: { puede_declarar: true, extra: [], n_extra: 2, n_declaradas: 2, n_por_incorporar: 0 } });
    expect(centroConforme("extra", decididas)).toBe(false);
  });
});
