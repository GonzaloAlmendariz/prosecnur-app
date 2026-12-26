// materialTelefonicaGuion.ts — el guion de llamada de la campaña telefónica (Material › Guion de llamada).
//
//   GET /api/recopiladores/campaigns/telefonica/guion?id=   el guion (el de partida si no hay uno guardado)
//   PUT /api/recopiladores/campaigns/telefonica/guion       {id, expected_revision, pasos?, objeciones?, restaurar?}
//
// Normalización defensiva: R serializa un vector de largo uno como escalar, un NA como `null` y una lista vacía
// como `{}`.

import { apiFetch, handle, headers } from "./core";

/** `indicacion`: el paso es para el operador y no se lee en voz alta. */
export type PasoDelGuion = { id: string; titulo: string; texto: string; indicacion?: boolean };
export type ObjecionDelGuion = { id: string; objecion: string; respuesta: string };

export type GuionTelefonico = {
  campaign_id: string;
  campana: string;
  /** Hay un guion guardado; si no, es el de partida. */
  propio: boolean;
  revision: number;
  actualizado_en: string | null;
  /** Los campos que admite el texto, sin llaves: Nombre, Operador, Estudio y los estratos que el operador ve en su hoja. */
  campos: string[];
  pasos: PasoDelGuion[];
  objeciones: ObjecionDelGuion[];
  /** El nombre con que se menciona el estudio en la llamada; vacío, el de la Ficha. */
  estudio: string;
};

/** Topes del backend (`collection_telefonica_guion.R`). */
export const GUION_PASOS_MAX = 20;
export const GUION_OBJECIONES_MAX = 20;
export const GUION_TITULO_MAX = 80;
export const GUION_TEXTO_MAX = 1200;
export const GUION_OBJECION_MAX = 200;
export const GUION_ESTUDIO_MAX = 120;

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
function lista(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export function normalizarGuion(valor: unknown): GuionTelefonico {
  const o = esRegistro(valor) ? valor : {};
  const revision = Number(escalar(o.revision));
  const campos = lista(o.campos).map(texto).filter(Boolean);
  return {
    campaign_id: texto(o.campaign_id),
    campana: texto(o.campana),
    propio: escalar(o.propio) === true,
    revision: Number.isFinite(revision) && revision >= 0 ? Math.floor(revision) : 0,
    actualizado_en: texto(o.actualizado_en) || null,
    campos: campos.length ? campos : ["Nombre", "Operador", "Estudio"],
    pasos: lista(o.pasos).filter(esRegistro).map((p, i) => ({ id: texto(p.id) || `paso-${i + 1}`, titulo: texto(p.titulo), texto: texto(p.texto), indicacion: escalar(p.indicacion) === true })),
    objeciones: lista(o.objeciones).filter(esRegistro).map((p, i) => ({
      id: texto(p.id) || `objecion-${i + 1}`,
      objecion: texto(p.objecion),
      respuesta: texto(p.respuesta),
    })),
    estudio: texto(o.estudio),
  };
}

const B = "/api/recopiladores/campaigns/telefonica/guion";

export async function apiGuionTelefonico(campaignId: string): Promise<GuionTelefonico> {
  const qs = new URLSearchParams({ id: campaignId });
  return normalizarGuion(await handle<unknown>(await apiFetch(`${B}?${qs.toString()}`, { headers: headers() })));
}

export type CambioDeGuion = { pasos: PasoDelGuion[]; objeciones: ObjecionDelGuion[]; estudio?: string } | { restaurar: true };

export async function apiGuardarGuionTelefonico(campaignId: string, cambio: CambioDeGuion, expectedRevision: number): Promise<GuionTelefonico> {
  return normalizarGuion(
    await handle<unknown>(
      await apiFetch(B, {
        method: "PUT",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, expected_revision: expectedRevision, ...cambio }),
      }),
    ),
  );
}
