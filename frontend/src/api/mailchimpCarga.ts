// Correo › Entrega › Envío por Mailchimp › Carga: qué haría la carga antes de hacerla (quiénes entran y salen de la
// etiqueta, qué datos cambiaron, quiénes quedan fuera y por qué). Backend: api/R/collection_mail_etiquetas.R y
// collection_mail_rechazos.R. Trae correos de participantes: las rutas solo existen en la app local.

import { apiFetch, handle, headers } from "./core";
import { booleano, enteroONulo, lista, registro, texto } from "./normalizarR";

export type GrupoDePersonas = { personas: number; correos: string[] };

export type CorreoEnDosPublicos = { correo: string; publico: string; otros: string[]; elegido: string };

export type CambiosDeLaCarga = {
  etiqueta: string;
  /** Etiqueta de la última carga, si era otra. */
  etiqueta_anterior: string;
  leido_en_mailchimp: boolean;
  personas: number;
  entran: GrupoDePersonas;
  salen: GrupoDePersonas;
  campos: { tag: string; nombre: string; personas: number }[];
  ya_respondieron: number;
  otro_publico: number;
  rechazos: GrupoDePersonas & { incluidos: boolean };
  compartidos: CorreoEnDosPublicos[];
};

// R entrega un vector de largo 1 como escalar.
const textos = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).map(texto).filter(Boolean);
const grupo = (v: unknown): GrupoDePersonas => ({ personas: enteroONulo(registro(v).personas) ?? 0, correos: textos(registro(v).correos) });

export function normalizarCambiosDeLaCarga(raw: unknown): CambiosDeLaCarga {
  const o = registro(raw);
  return {
    etiqueta: texto(o.etiqueta),
    etiqueta_anterior: texto(o.etiqueta_anterior),
    leido_en_mailchimp: booleano(o.leido_en_mailchimp),
    personas: enteroONulo(o.personas) ?? 0,
    entran: grupo(o.entran),
    salen: grupo(o.salen),
    campos: lista(o.campos).map((c) => ({ tag: texto(c.tag), nombre: texto(c.nombre), personas: enteroONulo(c.personas) ?? 0 })).filter((c) => c.personas > 0),
    ya_respondieron: enteroONulo(o.ya_respondieron) ?? 0,
    otro_publico: enteroONulo(o.otro_publico) ?? 0,
    rechazos: { ...grupo(o.rechazos), incluidos: booleano(registro(o.rechazos).incluidos) },
    compartidos: lista(o.compartidos).map((c) => ({ correo: texto(c.correo), publico: texto(c.publico), otros: textos(c.otros), elegido: texto(c.elegido) }))
      .filter((c) => c.correo),
  };
}

const RUTA = "/api/recopiladores/mail-sync/audience";
const put = async (url: string, body: unknown) => normalizarCambiosDeLaCarga(await handle<unknown>(await apiFetch(url, {
  method: "PUT", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(body),
})));

export async function apiCambiosDeLaCarga(campaignId: string, listId: string, signal?: AbortSignal): Promise<CambiosDeLaCarga> {
  const q = new URLSearchParams({ campaign_id: campaignId, list_id: listId });
  return normalizarCambiosDeLaCarga(await handle<unknown>(await apiFetch(`${RUTA}/cambios?${q.toString()}`, { headers: headers(), signal })));
}

export const apiElegirPublico = (campaignId: string, decisiones: { correo: string; publico: string }[]) =>
  put(`${RUTA}/publico`, { campaign_id: campaignId, decisiones });

export const apiIncluirRechazos = (campaignId: string, incluir: boolean) =>
  put(`${RUTA}/rechazos`, { campaign_id: campaignId, incluir });
