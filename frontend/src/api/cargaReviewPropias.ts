// Carga › Revisión: las columnas fuera del formulario con un solo criterio, la
// declaración (ADR 0106; decisión de Gonzalo del 2026-12-08). El motor publica
// en `/api/carga/review` el bloque `propias`: las mismas columnas propias que
// `GET /api/carga/base-variables` (con su propuesta y si están declaradas) más
// el relleno y la sospecha de dato personal que muestra la revisión.
//
// La reconciliación legada (`reconciliation`, `variables_extra_incluidas`) ya no
// cuenta en Revisión: una columna está incorporada si y solo si la base la
// declaró, como en Carga › Variables.

import { normalizarColumna, type ColumnaPropia } from "./baseVariables";
import { booleano, enteroONulo, lista, numeroONulo, registro } from "./normalizarR";
import { normalizeDatoPersonal, type DatoPersonal } from "./reconciliacionDatoPersonal";

/** Una columna propia de la base, como la lee Variables, con su relleno. */
export type CargaReviewPropia = ColumnaPropia & {
  fill_pct: number;
  n_fill: number;
  kind: "con_datos" | "vacia";
  personal?: DatoPersonal;
};

export type CargaReviewPropias = {
  /** La revisión habla de una base del estudio: se puede declarar desde aquí. */
  puede_declarar: boolean;
  extra: CargaReviewPropia[];
  n_extra: number;
  n_declaradas: number;
  n_por_incorporar: number;
};

/** `null` si el motor no publica el bloque (no pudo leer la base): la vista no afirma nada. */
export function normalizeCargaReviewPropias(raw: unknown): CargaReviewPropias | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const r = registro(raw);
  const extra = lista(r.extra).flatMap((e): CargaReviewPropia[] => {
    const columna = normalizarColumna(e);
    if (!columna) return [];
    const n_fill = enteroONulo(e.n_fill) ?? columna.n_validos;
    return [{
      ...columna,
      fill_pct: numeroONulo(e.fill_pct) ?? 0,
      n_fill,
      kind: e.kind === "vacia" || n_fill <= 0 ? "vacia" : "con_datos",
      personal: normalizeDatoPersonal(e.personal),
    }];
  });
  // Las cifras salen de la lista: un conteo que no cuadra con las filas no se cree.
  const n_declaradas = extra.filter((e) => e.declarada).length;
  return {
    puede_declarar: booleano(r.puede_declarar),
    extra,
    n_extra: extra.length,
    n_declaradas,
    n_por_incorporar: extra.length - n_declaradas,
  };
}
