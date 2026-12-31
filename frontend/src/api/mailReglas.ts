// Material de campo > Correo > Origen > Reglas: "Siempre reciben" y "Grupo de
// control" de una campaña de Mailchimp (motor: api/R/collection_mail_reglas.R).
//
// Base: /api/recopiladores/mail-reglas. La app es local: "Siempre reciben"
// devuelve los códigos o correos tal como se escribieron, para corregirlos.
// R serializa un vector de largo 1 como escalar y uno vacío como `{}` o `[]`:
// el normalizador lee todo eso como ausente.

import { apiFetch, handle, headers } from "./core";
import { normalizarCuenta, type CuentaDeDestinatarios } from "./mailDestinatarios";

const BASE = "/api/recopiladores/mail-reglas";

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
const uno = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const str = (v: unknown): string => {
  const x = uno(v);
  return typeof x === "string" ? (x === "NA" ? "" : x) : typeof x === "number" && Number.isFinite(x) ? String(x) : "";
};
const numOrNull = (v: unknown): number | null => {
  const x = uno(v);
  if (typeof x === "number" && Number.isFinite(x)) return x;
  if (typeof x === "string" && x.trim() && x !== "NA") {
    const n = Number(x);
    return Number.isFinite(n) ? n : null;
  }
  return null;
};
const num = (v: unknown): number => numOrNull(v) ?? 0;
const bool = (v: unknown): boolean => uno(v) === true;
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : v == null || (isRecord(v) && !Object.keys(v).length) ? [] : [v]);
const textos = (v: unknown): string[] => lista(v).map(str).filter(Boolean);

export const PORCENTAJES_DE_CONTROL = [5, 10, 15, 20, 25, 30, 35, 40, 45, 50] as const;

export type SiempreReciben = {
  activo: boolean;
  /** Lo escrito, tal cual: códigos o correos. */
  entradas: string[];
  /** Personas encontradas en la lista (0 si la regla está apagada). */
  personas: number;
  no_encontradas: string[];
  /** Códigos que calzan con más de una persona: no se aplican. */
  ambiguas: string[];
};

export type GrupoDeControl = {
  activo: boolean;
  porcentaje: number;
  semilla: number | null;
  /** ISO UTC; vacío si no se sorteó. */
  sorteado_en: string;
  /** Cuándo la carga de la audiencia lo marcó en Mailchimp (ISO UTC). */
  etiquetado_en: string;
  /** Etiqueta del grupo en Mailchimp. */
  etiqueta: string;
  /** Personas que entran al sorteo: efectivas, sin las que siempre reciben. */
  en_sorteo: number;
  /** Cuántas quedarían con el porcentaje actual. */
  previstas: number;
  /** Personas del grupo sorteado vigente. */
  personas: number;
  /** El grupo ya no calza con la lista o con "Siempre reciben": hay que volver a sortear. */
  desfasado: boolean;
};

export type ReglasDeCampana = {
  campaign_id: string;
  contactos: boolean;
  efectivos: number;
  siempre: SiempreReciben;
  control: GrupoDeControl;
  reciben_invitacion: number;
  /** Quiénes reciben y quiénes no, y por qué; `null` sin lista. */
  cuenta: CuentaDeDestinatarios | null;
};

export function normalizeReglasDeCampana(raw: unknown): ReglasDeCampana {
  const r = isRecord(raw) ? raw : {};
  const s = isRecord(r.siempre) ? r.siempre : {};
  const c = isRecord(r.control) ? r.control : {};
  return {
    campaign_id: str(r.campaign_id),
    contactos: bool(r.contactos),
    efectivos: num(r.efectivos),
    siempre: {
      activo: bool(s.activo),
      entradas: textos(s.entradas),
      personas: num(s.personas),
      no_encontradas: textos(s.no_encontradas),
      ambiguas: textos(s.ambiguas),
    },
    control: {
      activo: bool(c.activo),
      porcentaje: numOrNull(c.porcentaje) ?? 20,
      semilla: numOrNull(c.semilla),
      sorteado_en: str(c.sorteado_en),
      etiquetado_en: str(c.etiquetado_en),
      etiqueta: str(c.etiqueta),
      en_sorteo: num(c.en_sorteo),
      previstas: num(c.previstas),
      personas: num(c.personas),
      desfasado: bool(c.desfasado),
    },
    reciben_invitacion: num(r.reciben_invitacion),
    cuenta: normalizarCuenta(r.cuenta),
  };
}

const conCuerpo = (method: "POST" | "PUT", url: string, body: unknown) => apiFetch(url, {
  method,
  headers: headers({ "Content-Type": "application/json" }),
  body: JSON.stringify(body),
});

export async function apiReglasDeCampana(campaignId: string): Promise<ReglasDeCampana> {
  const url = `${BASE}?campaign_id=${encodeURIComponent(campaignId)}`;
  return normalizeReglasDeCampana(await handle<unknown>(await apiFetch(url, { headers: headers() })));
}

export type CambioDeReglas = {
  siempre_activo?: boolean;
  /** Códigos o correos separados por coma. */
  siempre?: string;
  control_activo?: boolean;
  porcentaje?: number;
};

export async function apiGuardarReglas(campaignId: string, cambio: CambioDeReglas): Promise<ReglasDeCampana> {
  return normalizeReglasDeCampana(await handle<unknown>(await conCuerpo("PUT", BASE, { campaign_id: campaignId, ...cambio })));
}

export async function apiSortearControl(campaignId: string, input: { semilla?: number; rehacer?: boolean } = {}): Promise<ReglasDeCampana> {
  return normalizeReglasDeCampana(await handle<unknown>(await conCuerpo("POST", `${BASE}/sortear`, { campaign_id: campaignId, ...input })));
}
