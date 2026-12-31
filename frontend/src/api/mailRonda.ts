// Correo › Preparación › Contactos: la lista de una ronda posterior, con quienes no respondieron en las anteriores.
// Backend: api/R/collection_mail_ronda.R.

import { apiFetch, handle, headers } from "./core";
import { normalizeMailRecipients, type MailRecipients } from "./materialMail";
import { booleano, enteroONulo, registro, texto } from "./normalizarR";

export type ListaDeLaRonda =
  | { disponible: false; motivo: string }
  | {
    disponible: true;
    origen: string;
    /** Fecha del corte de Monitoreo que se leyó; vacía si no la tiene. */
    corte: string;
    entran: number;
    sin_respuesta: number;
    parciales: number;
    efectivas: number;
    rechazos: number;
  };

export function normalizarListaDeLaRonda(raw: unknown): ListaDeLaRonda {
  const o = registro(raw);
  if (!booleano(o.disponible)) return { disponible: false, motivo: texto(o.motivo) };
  const n = (v: unknown) => enteroONulo(v) ?? 0;
  return {
    disponible: true, origen: texto(o.origen), corte: texto(o.corte), entran: n(o.entran), sin_respuesta: n(o.sin_respuesta),
    parciales: n(o.parciales), efectivas: n(o.efectivas), rechazos: n(o.rechazos),
  };
}

const RUTA = "/api/recopiladores/mail-contacts/ronda";

export async function apiListaDeLaRonda(campaignId: string, signal?: AbortSignal): Promise<ListaDeLaRonda> {
  const q = new URLSearchParams({ campaign_id: campaignId });
  return normalizarListaDeLaRonda(await handle<unknown>(await apiFetch(`${RUTA}?${q.toString()}`, { headers: headers(), signal })));
}

export async function apiUsarListaDeLaRonda(campaignId: string): Promise<MailRecipients> {
  return normalizeMailRecipients(await handle<unknown>(await apiFetch(RUTA, {
    method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify({ campaign_id: campaignId }),
  })));
}
