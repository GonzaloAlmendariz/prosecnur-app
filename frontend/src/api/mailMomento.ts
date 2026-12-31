// Correo › Seguimiento: respuestas por día al último envío, junto al envío siguiente.
// Backend: api/R/collection_mail_momento.R.

import { apiFetch, handle, headers } from "./core";
import { booleano, enteroONulo, lista, registro, texto } from "./normalizarR";

export type MomentoDelEnvio = {
  /** El último envío que salió, por ejemplo "Invitación". */
  envio: string;
  /** Día en que salió (AAAA-MM-DD). */
  salida: string;
  /** Momento en que Monitoreo leyó las respuestas. */
  corte: string;
  total: number;
  /** En cuántos días desde la salida llegó al menos el 90 %, y cuántas respuestas son. */
  primeros: number;
  en_primeros: number;
  dias: { fecha: string; n: number }[];
  siguiente: { label: string; fecha: string };
};

/** `null` cuando no hay cifra: pocas respuestas, el envío es reciente o la campaña no tiene otro envío pendiente. */
export function normalizarMomento(raw: unknown): MomentoDelEnvio | null {
  const o = registro(raw);
  const total = enteroONulo(o.total);
  const primeros = enteroONulo(o.primeros);
  const enPrimeros = enteroONulo(o.en_primeros);
  if (!booleano(o.disponible) || !total || !primeros || enPrimeros == null) return null;
  const siguiente = registro(o.siguiente);
  return {
    envio: texto(o.envio), salida: texto(o.salida), corte: texto(o.corte), total, primeros, en_primeros: enPrimeros,
    dias: lista(o.dias).map(registro).map((d) => ({ fecha: texto(d.fecha), n: enteroONulo(d.n) ?? 0 })),
    siguiente: { label: texto(siguiente.label), fecha: texto(siguiente.fecha) },
  };
}

export async function apiMomentoDelEnvio(campaignId: string, signal?: AbortSignal): Promise<MomentoDelEnvio | null> {
  const q = new URLSearchParams({ campaign_id: campaignId });
  return normalizarMomento(await handle<unknown>(
    await apiFetch(`/api/recopiladores/mail-campaign/momento?${q.toString()}`, { headers: headers(), signal }),
  ));
}
