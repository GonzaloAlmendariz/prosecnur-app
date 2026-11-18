// validacionPorCaso.ts — los hallazgos por caso de la última auditoría.
//
//   GET  /api/validacion/v2/hallazgos/por-caso       cada caso con las reglas que
//                                                    lo marcan, agrupadas por familia
//   POST /api/validacion/v2/hallazgos/por-caso/xlsx  lo mismo en Excel (entregable)
//
// Lo publica `validacion_matriz_casos.R`. Los ids de caso son los de la cola,
// las decisiones y GET /caso. Plumber escribe una lista de uno como objeto
// suelto y `NA` como `null`: el normalizador acepta esas formas y nunca vuelve
// 0 una cifra ausente.

import { apiFetch, handle, headers } from "./core";
import { enteroONulo, escalar, lista, registro, texto } from "./normalizarR";

export type FamiliaPorCaso = {
  familia: string;
  nombre: string;
  /** Casos que alguna regla de la familia marca. */
  nCasos: number;
  /** Reglas de la familia que marcan al menos un caso. */
  nReglas: number;
};

export type ReglaPorCaso = {
  id: string;
  nombre: string;
  familia: string;
  nCasos: number;
};

export type CasoPorFamilias = {
  id: string;
  /** El número de encuesta declarado en la ficha del caso; null sin declaración o sin valor. */
  numero: string | null;
  /** Reglas distintas que marcan al caso. */
  total: number;
  /** Por familia, los ids de las reglas que lo marcan. */
  celdas: Record<string, string[]>;
};

export type HallazgosPorCaso = {
  auditadaEn: string | null;
  /** La pregunta del número de encuesta, si se declaró. */
  numeroEncuesta: { variable: string; etiqueta: string | null } | null;
  nCasosEvaluados: number | null;
  familias: FamiliaPorCaso[];
  reglas: Record<string, ReglaPorCaso>;
  casos: CasoPorFamilias[];
};

function textoONulo(v: unknown): string | null {
  const t = texto(v);
  return t && t !== "NA" ? t : null;
}

function ids(v: unknown): string[] {
  const crudo = Array.isArray(v) ? v : v === undefined || v === null ? [] : [v];
  return crudo.map((x) => textoONulo(escalar(x))).filter((x): x is string => x !== null);
}

export function normalizarHallazgosPorCaso(crudo: unknown): HallazgosPorCaso {
  const r = registro(crudo);
  const familias = lista(r.familias)
    .map((f): FamiliaPorCaso | null => {
      const familia = textoONulo(f.familia);
      if (!familia) return null;
      return {
        familia,
        nombre: textoONulo(f.nombre) ?? "Otro tipo de regla",
        nCasos: enteroONulo(f.n_casos) ?? 0,
        nReglas: enteroONulo(f.n_reglas) ?? 0,
      };
    })
    .filter((f): f is FamiliaPorCaso => f !== null);
  const reglas: Record<string, ReglaPorCaso> = {};
  for (const x of lista(r.reglas)) {
    const id = textoONulo(x.id_regla);
    if (!id) continue;
    reglas[id] = {
      id,
      nombre: textoONulo(x.nombre) ?? id,
      familia: textoONulo(x.familia) ?? "otro",
      nCasos: enteroONulo(x.n_casos) ?? 0,
    };
  }
  const casos = lista(r.casos)
    .map((c): CasoPorFamilias | null => {
      const id = textoONulo(c.id_caso);
      if (!id) return null;
      const celdas: Record<string, string[]> = {};
      for (const [familia, valor] of Object.entries(registro(c.celdas))) {
        const deLaFamilia = ids(valor);
        if (deLaFamilia.length) celdas[familia] = deLaFamilia;
      }
      const sumadas = new Set(Object.values(celdas).flat()).size;
      return { id, numero: textoONulo(c.numero), total: enteroONulo(c.total) ?? sumadas, celdas };
    })
    .filter((c): c is CasoPorFamilias => c !== null);
  const numero = registro(r.numero_encuesta);
  const variable = textoONulo(numero.variable);
  return {
    auditadaEn: textoONulo(r.auditada_en),
    numeroEncuesta: variable ? { variable, etiqueta: textoONulo(numero.etiqueta) } : null,
    nCasosEvaluados: enteroONulo(r.n_casos_evaluados),
    familias,
    reglas,
    casos,
  };
}

/** 409 `E_NO_AUDITORIA` si la base no tiene auditoría. */
export async function apiHallazgosPorCaso(
  baseNombre?: string | null,
  opciones: { signal?: AbortSignal } = {},
): Promise<HallazgosPorCaso> {
  const h = headers();
  if (baseNombre) h["X-Base-Nombre"] = baseNombre;
  const crudo = await handle<unknown>(
    await apiFetch("/api/validacion/v2/hallazgos/por-caso", { headers: h, signal: opciones.signal }),
  );
  return normalizarHallazgosPorCaso(crudo);
}

/**
 * El Excel de los hallazgos por caso para revisar las fichas (hojas "Por
 * encuesta", "Detalle" y "Reglas"). Devuelve la respuesta de entregable tal
 * cual: la lee el kit de entregables (`archivoDesdeRespuesta`).
 */
export async function apiExportarHallazgosPorCaso(baseNombre?: string | null): Promise<unknown> {
  const h = headers();
  if (baseNombre) h["X-Base-Nombre"] = baseNombre;
  return handle<unknown>(
    await apiFetch("/api/validacion/v2/hallazgos/por-caso/xlsx", { method: "POST", headers: h }),
  );
}
