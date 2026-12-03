// materialCorreoAprobacion.ts: la aprobación del cliente de una campaña de correo (Material de campo > Correo >
// Revisión, ADR 0155 §5).
//
//   GET    /api/recopiladores/correo/aprobacion?campaign_id=      historial, estado y cambios después de aprobar
//   POST   /api/recopiladores/correo/aprobacion                   {campaign_id, tipo, fecha, detalle}
//   DELETE /api/recopiladores/correo/aprobacion?campaign_id=&id=  quita un hito anotado por error
//
// Normalización defensiva: R serializa un vector de largo uno como escalar y una lista vacía como `{}`.

import { apiFetch, handle, headers } from "./core";
import { lista, registro, texto } from "./normalizarR";

export type TipoDeHito = "html_enviado" | "prueba_cliente" | "aprobado" | "observado";
export type EstadoDeAprobacion = "sin_aprobar" | "aprobado" | "cambio_despues";

export type HitoDeAprobacion = { id: string; tipo: TipoDeHito; rotulo: string; fecha: string; detalle: string };

export type AprobacionDelCorreo = {
  campaign_id: string;
  estado: EstadoDeAprobacion;
  aprobado_en: string | null;
  /** Lo que cambió desde la última aprobación, nombrado como lo ve el analista. */
  cambios: string[];
  eventos: HitoDeAprobacion[];
  tipos: { id: TipoDeHito; rotulo: string }[];
};

const TIPOS: readonly TipoDeHito[] = ["html_enviado", "prueba_cliente", "aprobado", "observado"];
const ESTADOS: readonly EstadoDeAprobacion[] = ["sin_aprobar", "aprobado", "cambio_despues"];

function textos(v: unknown): string[] {
  const items = Array.isArray(v) ? v : typeof v === "string" ? [v] : [];
  return items.map(texto).filter(Boolean);
}

export function normalizarAprobacion(raw: unknown): AprobacionDelCorreo {
  const o = registro(raw);
  const estado = texto(o.estado) as EstadoDeAprobacion;
  return {
    campaign_id: texto(o.campaign_id),
    estado: ESTADOS.includes(estado) ? estado : "sin_aprobar",
    aprobado_en: texto(o.aprobado_en) || null,
    cambios: textos(o.cambios),
    eventos: lista(o.eventos).map((e) => {
      const x = registro(e);
      return { id: texto(x.id), tipo: texto(x.tipo) as TipoDeHito, rotulo: texto(x.rotulo), fecha: texto(x.fecha), detalle: texto(x.detalle) };
    }).filter((e) => e.id && TIPOS.includes(e.tipo)),
    tipos: lista(o.tipos).map((t) => {
      const x = registro(t);
      return { id: texto(x.id) as TipoDeHito, rotulo: texto(x.rotulo) };
    }).filter((t) => TIPOS.includes(t.id)),
  };
}

const RUTA = "/api/recopiladores/correo/aprobacion";

export async function apiAprobacionDelCorreo(campaignId: string): Promise<AprobacionDelCorreo> {
  const q = new URLSearchParams({ campaign_id: campaignId });
  return normalizarAprobacion(await handle<unknown>(await apiFetch(`${RUTA}?${q}`, { headers: headers() })));
}

export async function apiAnotarHitoDeAprobacion(entrada: { campaign_id: string; tipo: TipoDeHito; fecha: string; detalle?: string }): Promise<AprobacionDelCorreo> {
  return normalizarAprobacion(await handle<unknown>(await apiFetch(RUTA, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(entrada),
  })));
}

export async function apiQuitarHitoDeAprobacion(campaignId: string, id: string): Promise<AprobacionDelCorreo> {
  const q = new URLSearchParams({ campaign_id: campaignId, id });
  return normalizarAprobacion(await handle<unknown>(await apiFetch(`${RUTA}?${q}`, { method: "DELETE", headers: headers() })));
}
