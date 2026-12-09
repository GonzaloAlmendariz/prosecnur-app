// materialMailAudiencia.ts — vista previa de la carga de la audiencia de Mailchimp (Correo › Entrega › Audiencia).
//
//   GET /api/recopiladores/mail-sync/audience/columnas?campaign_id=   campos de combinación y etiquetas que sube la carga
//
// Normalización defensiva: R serializa un vector de largo uno como escalar, un NA como `null` y una lista vacía
// como `{}`.

import { apiFetch, handle, headers } from "./core";

export type CampoDeLaAudiencia = { tag: string; nombre: string; ejemplo: string };
export type EtiquetaDeLaAudiencia = { nombre: string; personas: number; que: "publico" | "control" };

export type ColumnasDeLaAudiencia = {
  campaign_id: string;
  personas: number;
  campos: CampoDeLaAudiencia[];
  etiquetas: EtiquetaDeLaAudiencia[];
  /** Por qué la carga no saldría todavía (la causa de la revisión o la falta de contactos). */
  bloqueo: string | null;
};

function esRegistro(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}
function escalar(v: unknown): unknown {
  return Array.isArray(v) && v.length === 1 ? v[0] : v;
}
function texto(v: unknown): string {
  const x = escalar(v);
  return typeof x === "string" ? x : typeof x === "number" ? String(x) : "";
}
function entero(v: unknown): number {
  const n = Number(escalar(v));
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : 0;
}
function lista(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export function normalizarColumnasDeLaAudiencia(valor: unknown): ColumnasDeLaAudiencia {
  const o = esRegistro(valor) ? valor : {};
  return {
    campaign_id: texto(o.campaign_id),
    personas: entero(o.personas),
    campos: lista(o.campos).filter(esRegistro).map((c) => ({ tag: texto(c.tag), nombre: texto(c.nombre), ejemplo: texto(c.ejemplo) }))
      .filter((c) => c.tag !== ""),
    etiquetas: lista(o.etiquetas).filter(esRegistro).map((e) => ({
      nombre: texto(e.nombre),
      personas: entero(e.personas),
      que: texto(e.que) === "control" ? ("control" as const) : ("publico" as const),
    })).filter((e) => e.nombre !== ""),
    bloqueo: texto(o.bloqueo) || null,
  };
}

export async function apiColumnasDeLaAudiencia(campaignId: string): Promise<ColumnasDeLaAudiencia> {
  const qs = new URLSearchParams({ campaign_id: campaignId });
  return normalizarColumnasDeLaAudiencia(
    await handle<unknown>(await apiFetch(`/api/recopiladores/mail-sync/audience/columnas?${qs.toString()}`, { headers: headers() })),
  );
}
