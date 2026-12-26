// materialCorreoPrueba.ts: la lista de prueba del correo (Material de campo > Correo > Revisión, ADR 0155 §5).
//
//   GET  /api/recopiladores/correo/prueba?campaign_id=   lista del equipo, quiénes reciben en esta campaña, última prueba
//   PUT  /api/recopiladores/correo/prueba/lista          {campaign_id, personas}
//   PUT  /api/recopiladores/correo/prueba/incluir        {campaign_id, excluidos}
//   POST /api/recopiladores/correo/prueba/preparar       {campaign_id, send_id, list_id, from_name, reply_to}
//
// Trae correos del equipo: la ruta solo existe en la app local.

import { apiFetch, handle, headers } from "./core";
import { booleano, enteroONulo, lista, registro, texto } from "./normalizarR";

export type PersonaDePrueba = { id: string; nombre: string; equipo: string; correo: string; incluida: boolean;
  /** Público del estudio en cuya lista también está; vacío si no está en ninguna. */
  en_lista: string;
};

export type ListaDePrueba = {
  campaign_id: string;
  etiqueta: string;
  personas: PersonaDePrueba[];
  incluidas: number;
  ultima: { fecha: string; envio: string; personas: number; edit_url: string } | null;
  envios: { send_id: string; label: string }[];
  borrador?: { edit_url: string; recipient_count: number | null };
};

export function normalizarListaDePrueba(raw: unknown): ListaDePrueba {
  const o = registro(raw);
  const u = registro(o.ultima);
  const b = registro(o.borrador);
  const personas = lista(o.personas).map((p) => ({
    id: texto(p.id), nombre: texto(p.nombre), equipo: texto(p.equipo), correo: texto(p.correo), incluida: booleano(p.incluida), en_lista: texto(p.en_lista),
  })).filter((p) => p.id);
  return {
    campaign_id: texto(o.campaign_id),
    etiqueta: texto(o.etiqueta),
    personas,
    incluidas: enteroONulo(o.incluidas) ?? personas.filter((p) => p.incluida).length,
    ultima: texto(u.fecha) ? { fecha: texto(u.fecha), envio: texto(u.envio), personas: enteroONulo(u.personas) ?? 0, edit_url: texto(u.edit_url) } : null,
    envios: lista(o.envios).map((e) => ({ send_id: texto(e.send_id), label: texto(e.label) })).filter((e) => e.send_id),
    ...(texto(b.edit_url) ? { borrador: { edit_url: texto(b.edit_url), recipient_count: enteroONulo(b.recipient_count) } } : {}),
  };
}

const RUTA = "/api/recopiladores/correo/prueba";
const json = (method: string, body: unknown) => ({ method, headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(body) });

export async function apiListaDePrueba(campaignId: string): Promise<ListaDePrueba> {
  const q = new URLSearchParams({ campaign_id: campaignId });
  return normalizarListaDePrueba(await handle<unknown>(await apiFetch(`${RUTA}?${q}`, { headers: headers() })));
}

export async function apiGuardarListaDePrueba(campaignId: string, personas: { id?: string; nombre: string; equipo: string; correo: string }[]): Promise<ListaDePrueba> {
  return normalizarListaDePrueba(await handle<unknown>(await apiFetch(`${RUTA}/lista`, json("PUT", { campaign_id: campaignId, personas }))));
}

export async function apiIncluirEnPrueba(campaignId: string, excluidos: string[]): Promise<ListaDePrueba> {
  return normalizarListaDePrueba(await handle<unknown>(await apiFetch(`${RUTA}/incluir`, json("PUT", { campaign_id: campaignId, excluidos }))));
}

export async function apiPrepararPruebaReal(entrada: { campaign_id: string; send_id: string; list_id: string; from_name: string; reply_to: string }): Promise<ListaDePrueba> {
  return normalizarListaDePrueba(await handle<unknown>(await apiFetch(`${RUTA}/preparar`, json("POST", entrada))));
}
