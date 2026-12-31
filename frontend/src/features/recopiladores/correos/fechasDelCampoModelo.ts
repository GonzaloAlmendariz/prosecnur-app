// Las fechas del correo que pasan del cierre del campo (chequeo `field_dates`): qué dice el texto, cambiarla por la del
// cierre y dejarla como está. Puro salvo `apiDejarFecha`.

import type { MailBlock, MailCheck, MailTemplate } from "../../../api/materialMail";
import { apiFetch, handle, headers } from "../../../api/core";

export type FechaPosterior = { bloque: string; fecha: string; cierre: string; texto: string; propuesta: string };

/** Una fila por fecha distinta: repetida en dos párrafos, se cambia en los dos. */
export function fechasPosteriores(check: Pick<MailCheck, "code" | "items">): FechaPosterior[] {
  if (check.code !== "field_dates") return [];
  const vistas = new Set<string>();
  return check.items.flatMap((i) => {
    if (typeof i === "string") return [];
    const texto = String(i.texto ?? "");
    if (!texto || vistas.has(texto)) return [];
    vistas.add(texto);
    return [{ bloque: String(i.block_id ?? ""), fecha: String(i.fecha ?? ""), cierre: String(i.cierre ?? ""), texto, propuesta: String(i.propuesta ?? "") }];
  });
}

function reemplazar<T>(valor: T, antes: string, despues: string): T {
  if (typeof valor === "string") return valor.split(antes).join(despues) as T;
  if (Array.isArray(valor)) return valor.map((v: unknown) => reemplazar(v, antes, despues)) as T;
  if (valor && typeof valor === "object") {
    return Object.fromEntries(Object.entries(valor).map(([k, v]) => [k, reemplazar<unknown>(v, antes, despues)])) as T;
  }
  return valor;
}

/** Cambia la fecha en el asunto, la vista previa, los bloques y los datos de la campaña. */
export function conFechaDelCierre(t: MailTemplate, f: Pick<FechaPosterior, "texto" | "propuesta">): MailTemplate {
  const cambia = <T,>(v: T) => reemplazar(v, f.texto, f.propuesta);
  return {
    ...t, subject: cambia(t.subject), preheader: cambia(t.preheader), blocks: t.blocks.map((b): MailBlock => cambia(b)),
    ...(t.constants ? { constants: cambia(t.constants) } : {}),
  };
}

export async function apiDejarFecha(campaignId: string, fecha: string): Promise<void> {
  await handle<unknown>(await apiFetch("/api/recopiladores/mail-template/fecha-campo", {
    method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify({ campaign_id: campaignId, fecha }),
  }));
}
