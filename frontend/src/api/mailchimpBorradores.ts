// Correo › Entrega › Envío por Mailchimp › Borradores: en qué se diferencia un borrador del correo de hoy, los otros
// borradores del mismo envío y la lista frente a quienes recibirían. Backend: api/R/collection_mail_borradores.R. La
// comparación trae correos de participantes: las rutas solo existen en la app local.

import { apiFetch, handle, headers } from "./core";
import { booleano, enteroONulo, lista, registro, texto } from "./normalizarR";

export type CampoDelBorrador = "asunto" | "avance" | "remitente" | "respuesta" | "texto" | "formato";
export type DiferenciaDelBorrador = { campo: CampoDelBorrador; antes: string; ahora: string; cantidad: number | null };
export type BorradorAnterior = { mailchimp_campaign_id: string; estado: string; send_time: string; at: string; edit_url: string };

const CAMPOS: readonly CampoDelBorrador[] = ["asunto", "avance", "remitente", "respuesta", "texto", "formato"];

export function normalizarDiferencias(v: unknown): DiferenciaDelBorrador[] {
  return lista(v).map((d) => ({ campo: texto(d.campo) as CampoDelBorrador, antes: texto(d.antes), ahora: texto(d.ahora), cantidad: enteroONulo(d.cantidad) }))
    .filter((d) => CAMPOS.includes(d.campo));
}

export function normalizarAnteriores(v: unknown): BorradorAnterior[] {
  return lista(v).map((b) => {
    const url = texto(b.edit_url);
    return {
      mailchimp_campaign_id: texto(b.mailchimp_campaign_id), estado: texto(b.estado), send_time: texto(b.send_time), at: texto(b.at),
      edit_url: /^https:\/\/[a-z0-9-]+\.admin\.mailchimp\.com\//i.test(url) ? url : "",
    };
  }).filter((b) => b.mailchimp_campaign_id);
}

export type MotivoDeDiferencia = "respondio" | "control" | "otro_publico" | "rechazo" | "no_contactar" | "fuera_de_lista" | "sin_etiqueta" | "excluidos";
export type GrupoDeDiferencia = { motivo: MotivoDeDiferencia; personas: number; correos: string[] };

export type DestinatariosDelEnvio = {
  etiqueta: string;
  /** Etiqueta que el envío deja fuera; vacía si va a todos. */
  excluye: string;
  existe_etiqueta: boolean;
  lista: number;
  reciben: number;
  coinciden: number;
  /** Recibirían y no están en la lista. */
  de_mas: GrupoDeDiferencia[];
  /** Están en la lista y no recibirían. */
  de_menos: GrupoDeDiferencia[];
  /** Personas de la última corrección, si se puede deshacer. */
  deshacer: { personas: number; at: string } | null;
};

const textos = (v: unknown): string[] => (Array.isArray(v) ? v : typeof v === "string" ? [v] : []).map(texto).filter(Boolean);
const grupos = (v: unknown): GrupoDeDiferencia[] => lista(v).map((g) => ({
  motivo: texto(g.motivo) as MotivoDeDiferencia, personas: enteroONulo(g.personas) ?? 0, correos: textos(g.correos),
})).filter((g) => g.personas > 0);

export function normalizarDestinatarios(raw: unknown): DestinatariosDelEnvio {
  const o = registro(raw);
  const d = registro(o.deshacer);
  const n = enteroONulo(d.personas) ?? 0;
  return {
    etiqueta: texto(o.etiqueta), excluye: texto(o.excluye), existe_etiqueta: booleano(o.existe_etiqueta),
    lista: enteroONulo(o.lista) ?? 0, reciben: enteroONulo(o.reciben) ?? 0, coinciden: enteroONulo(o.coinciden) ?? 0,
    de_mas: grupos(o.de_mas), de_menos: grupos(o.de_menos),
    deshacer: n > 0 ? { personas: n, at: texto(d.at) } : null,
  };
}

const RUTA = "/api/recopiladores/mail-sync";
export type EnvioEnCuestion = { campaign_id: string; send_id: string; list_id: string };
const post = async (url: string, body: unknown) => handle<unknown>(await apiFetch(url, {
  method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(body),
}));

export async function apiDestinatarios(e: EnvioEnCuestion): Promise<DestinatariosDelEnvio> {
  const q = new URLSearchParams(e);
  return normalizarDestinatarios(await handle<unknown>(await apiFetch(`${RUTA}/destinatarios?${q.toString()}`, { headers: headers() })));
}
export const apiCorregirDestinatarios = async (e: EnvioEnCuestion) => normalizarDestinatarios(await post(`${RUTA}/destinatarios/corregir`, e));
export const apiDeshacerDestinatarios = async (e: EnvioEnCuestion) => normalizarDestinatarios(await post(`${RUTA}/destinatarios/deshacer`, e));

/** Borra en Mailchimp un borrador que creó la app. `programado`: la persona confirmó que se borra aunque tenga fecha. */
export async function apiEliminarBorrador(e: { campaign_id: string; send_id: string; mailchimp_campaign_id: string; programado: boolean }): Promise<void> {
  await post(`${RUTA}/borrador/eliminar`, e);
}
