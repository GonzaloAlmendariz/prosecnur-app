// Usos de los códigos de un formulario en Monitoreo, Analítica, Gráficos y Dashboard. Backend: xlsform_usos.R.

import { apiFetch, handle, headers } from "./core";

export type UsoEnModulo = { variable: string; modulo: string; detalle: string[] };

export type UsosDelFormulario = {
  usos: UsoEnModulo[];
  /** Códigos que también tiene otro formulario del estudio: no se cambian en los módulos. */
  compartidas: string[];
  conRespuestas: boolean;
};

const textos = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).filter((x): x is string => typeof x === "string");

export function normalizarUsos(raw: unknown): UsosDelFormulario {
  const r = (raw ?? {}) as Record<string, unknown>;
  return {
    usos: (Array.isArray(r.usos) ? r.usos : []).flatMap((u: Record<string, unknown>) =>
      typeof u?.variable === "string" && typeof u.modulo === "string"
        ? [{ variable: u.variable, modulo: u.modulo, detalle: textos(u.detalle) }] : []),
    compartidas: textos(r.compartidas),
    conRespuestas: r.con_respuestas !== false,
  };
}

const ruta = (formId: string) => `/api/xlsform-editor/forms/${encodeURIComponent(formId)}/usos`;

export async function apiUsosDelFormulario(formId: string): Promise<UsosDelFormulario> {
  return normalizarUsos(await handle<unknown>(await apiFetch(ruta(formId), { method: "GET", headers: headers() })));
}

/** Devuelve los módulos en los que cambió. */
export async function apiRenombrarEnModulos(formId: string, de: string, a: string): Promise<string[]> {
  const r = await handle<{ modulos?: unknown }>(await apiFetch(`${ruta(formId)}/renombrar`, {
    method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify({ de, a }),
  }));
  return textos(r.modulos);
}
