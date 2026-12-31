// materialPlanDelEstudio.ts — Material de campo › Campañas: el plan del estudio por público.
//
//   GET  /api/recopiladores/campaigns/conjunto            (api/R/collection_campaigns_conjunto.R)
//   POST /api/recopiladores/campaigns/conjunto/conciliar  (api/R/collection_campaigns_conciliar.R)
//
// Por público: los envíos del plan de sus campañas de correo con su fecha prevista y su estado (enviado según la
// última lectura de Mailchimp, borrador, exportado o previsto), los envíos que Mailchimp hizo fuera del plan y las
// campañas de los otros canales. Normalización defensiva: R manda un escalar por vector de largo uno, `{}` por
// lista vacía y NA como `null` o "NA".

import type { TipoDeCampana } from "./materialCampanas";
import { TIPOS_DE_CAMPANA } from "./materialCampanas";
import { MAIL_PLATFORMS, type MailPlatform } from "./materialMail";
import { apiFetch, handle, headers } from "./core";

export const ESTADOS_DE_ENVIO = ["enviado", "borrador", "exportado", "previsto"] as const;
export type EstadoDeEnvio = (typeof ESTADOS_DE_ENVIO)[number];

/**
 * Qué rindió un envío del plan o una ronda de Mailchimp en un público. Cifras de Monitoreo › Correo
 * (collection_campaigns_efectividad.R): recibieron = entregados; abrieron y clic, personas sobre los que recibieron;
 * respondieron, respuestas efectivas atribuidas; aporte, respondieron sobre la base alcanzable del público (0 a 1).
 */
export type Efectividad = {
  recibieron: number | null;
  abrieron: number | null;
  clic: number | null;
  respondieron: number | null;
  aporte: number | null;
};

export type EnvioDelPlan = {
  campanaId: string;
  campana: string;
  /** La ronda del público que abre su campaña (acreditación); null si el estudio no tiene rondas. */
  ronda: number | null;
  sendId: string;
  label: string;
  kind: "invitacion" | "recordatorio";
  posicion: number;
  /** AAAA-MM-DD prevista, o "" sin fecha. */
  fecha: string;
  audiencia: string;
  /** Con qué se envía: en Mailchimp un recordatorio va a todos los que no completaron. */
  plataforma: MailPlatform | null;
  estado: EstadoDeEnvio;
  enviadoAt: string;
  enviados: number | null;
  /** Cuántas campañas de Mailchimp lo enviaron (grupos A y B de una prueba de horarios: 2). */
  grupos: number;
  /**
   * Cómo se sabe que salió: "id" por el registro envío y campaña de Mailchimp; "orden" porque, sin registro de la
   * app en ese público, la ronda de Mailchimp de su lugar por fecha ocupa este envío; null si no salió.
   */
  conciliadoPor: "id" | "orden" | null;
  efectividad: Efectividad | null;
};

/** Envíos que Mailchimp hizo sin envío del plan de la app, juntados por día (los grupos de una ronda salen juntos). */
export type RondaFueraDelPlan = {
  dia: string;
  campanas: number;
  enviados: number | null;
  titulos: string[];
  campanaId: string;
  efectividad: Efectividad | null;
};
/** Qué es para el plan una campaña de Mailchimp: un envío, un grupo de un envío o un envío fuera del plan. */
export type UsoEnElPlan = "envio" | "grupo" | "fuera";
/** De dónde sale hoy esa asignación: el registro (borrador de la app o conciliación a mano), el orden por fecha o nada. */
export type AsignadoPor = "registro" | "orden" | "sin_asignar";

/** Una campaña de Mailchimp de un público, con lo que hoy dice el plan de ella: una fila del diálogo de conciliación. */
export type EnvioDeMailchimp = {
  mcId: string;
  titulo: string;
  enviadoAt: string;
  enviados: number | null;
  campanaId: string;
  sendId: string;
  uso: UsoEnElPlan;
  grupo: string;
  por: AsignadoPor;
};

/** Una decisión del diálogo; "automatico" borra la decisión guardada. `campaignId` va sin el prefijo "correo.". */
export type Conciliacion = {
  mcId: string;
  uso: UsoEnElPlan | "automatico";
  campaignId?: string;
  sendId?: string;
  grupo?: string;
};

export type OtraCampana = { id: string; tipo: TipoDeCampana; name: string; ronda: number | null };
export type PublicoDelPlan = {
  publico: string;
  envios: EnvioDelPlan[];
  fueraDelPlan: RondaFueraDelPlan[];
  otras: OtraCampana[];
  /** Sus campañas de Mailchimp, en orden de envío (vacío sin lectura). */
  mailchimp?: EnvioDeMailchimp[];
  /** Universo del público menos correos inválidos sin respuesta (Monitoreo); null sin universo cruzado. */
  baseAlcanzable: number | null;
  efectivas: number | null;
};

/** De dónde salen las cifras por envío: Monitoreo con su universo, solo el reporte de Mailchimp, o nada leído. */
export type FuenteDeEfectividad = "monitoreo" | "sin_universo" | "sin_lectura";

export type PlanDelEstudio = {
  hoy: string;
  /** Cuándo Monitoreo leyó Mailchimp por última vez; "" si nunca. */
  lecturaMailchimpAt: string;
  /** Primera fecha prevista del plan: antes de ella, un envío sin registro de la app no se cuenta. "" sin fechas. */
  inicio: string;
  /** Cuántos envíos de la audiencia (compartida) quedaron fuera por ser anteriores al inicio. */
  anterioresAlInicio: number;
  /** Envíos sin registro cuyos destinatarios son de otro estudio (audiencia compartida); no se cuentan. */
  deOtroEstudio: number;
  efectividadFuente: FuenteDeEfectividad;
  publicos: PublicoDelPlan[];
  sinPublicoMailchimp: RondaFueraDelPlan[];
};

type Registro = Record<string, unknown>;
const esRegistro = (x: unknown): x is Registro => typeof x === "object" && x !== null && !Array.isArray(x);

function texto(x: unknown): string {
  const v = Array.isArray(x) ? x[0] : x;
  if (v === null || v === undefined || v === "NA") return "";
  return typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "";
}

function entero(x: unknown): number | null {
  const v = Array.isArray(x) ? x[0] : x;
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function lista(x: unknown): unknown[] {
  if (Array.isArray(x)) return x;
  if (esRegistro(x)) return Object.keys(x).length ? [x] : [];
  return [];
}

function proporcion(x: unknown): number | null {
  const v = Array.isArray(x) ? x[0] : x;
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function normalizarEfectividad(x: unknown): Efectividad | null {
  if (!esRegistro(x) || !Object.keys(x).length) return null;
  return {
    recibieron: entero(x.recibieron),
    abrieron: entero(x.abrieron),
    clic: entero(x.clic),
    respondieron: entero(x.respondieron),
    aporte: proporcion(x.aporte),
  };
}

function normalizarEnvio(x: unknown): EnvioDelPlan | null {
  if (!esRegistro(x)) return null;
  const sendId = texto(x.send_id);
  const campanaId = texto(x.campana_id);
  if (!sendId || !campanaId) return null;
  const estado = texto(x.estado);
  return {
    campanaId,
    campana: texto(x.campana),
    ronda: entero(x.ronda),
    sendId,
    label: texto(x.label) || sendId,
    kind: texto(x.kind) === "invitacion" ? "invitacion" : "recordatorio",
    posicion: entero(x.posicion) ?? 0,
    fecha: /^\d{4}-\d{2}-\d{2}$/.test(texto(x.fecha)) ? texto(x.fecha) : "",
    audiencia: texto(x.audiencia),
    plataforma: MAIL_PLATFORMS.find((p) => p === texto(x.plataforma)) ?? null,
    estado: (ESTADOS_DE_ENVIO as readonly string[]).includes(estado) ? (estado as EstadoDeEnvio) : "previsto",
    enviadoAt: texto(x.enviado_at),
    enviados: entero(x.enviados),
    grupos: entero(x.grupos) ?? 0,
    conciliadoPor: texto(x.conciliado_por) === "orden" ? "orden" : texto(x.conciliado_por) === "id" ? "id" : null,
    efectividad: normalizarEfectividad(x.efectividad),
  };
}

function normalizarFuera(x: unknown): RondaFueraDelPlan | null {
  if (!esRegistro(x)) return null;
  const dia = texto(x.dia);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dia)) return null;
  const titulos = (Array.isArray(x.titulos) ? x.titulos : [x.titulos]).map(texto).filter(Boolean);
  return { dia, campanas: entero(x.campanas) ?? titulos.length, enviados: entero(x.enviados), titulos, campanaId: texto(x.campana_id),
    efectividad: normalizarEfectividad(x.efectividad) };
}

function normalizarDeMailchimp(x: unknown): EnvioDeMailchimp | null {
  if (!esRegistro(x)) return null;
  const mcId = texto(x.mc_id);
  if (!mcId) return null;
  const uso = texto(x.uso);
  const por = texto(x.por);
  return {
    mcId, titulo: texto(x.titulo), enviadoAt: texto(x.enviado_at), enviados: entero(x.enviados),
    campanaId: texto(x.campana_id), sendId: texto(x.send_id),
    uso: uso === "grupo" ? "grupo" : uso === "fuera" ? "fuera" : "envio",
    grupo: texto(x.grupo),
    por: por === "registro" ? "registro" : por === "orden" ? "orden" : "sin_asignar",
  };
}

function normalizarOtra(x: unknown): OtraCampana | null {
  if (!esRegistro(x)) return null;
  const tipo = texto(x.tipo);
  const id = texto(x.id);
  if (!id || !(TIPOS_DE_CAMPANA as readonly string[]).includes(tipo)) return null;
  return { id, tipo: tipo as TipoDeCampana, name: texto(x.name), ronda: entero(x.ronda) };
}

const sinNulos = <T,>(xs: (T | null)[]): T[] => xs.filter((x): x is T => x !== null);

export function normalizarPlanDelEstudio(x: unknown): PlanDelEstudio {
  const r = esRegistro(x) ? x : {};
  return {
    hoy: texto(r.hoy),
    lecturaMailchimpAt: texto(r.lectura_mailchimp_at),
    inicio: texto(r.inicio),
    anterioresAlInicio: entero(r.anteriores_al_inicio) ?? 0,
    deOtroEstudio: entero(r.de_otro_estudio) ?? 0,
    efectividadFuente: texto(r.efectividad_fuente) === "monitoreo" ? "monitoreo"
      : texto(r.efectividad_fuente) === "sin_universo" ? "sin_universo" : "sin_lectura",
    publicos: sinNulos(lista(r.publicos).map((p) => {
      if (!esRegistro(p) || !texto(p.publico)) return null;
      return {
        publico: texto(p.publico),
        envios: sinNulos(lista(p.envios).map(normalizarEnvio)),
        fueraDelPlan: sinNulos(lista(p.fuera_del_plan).map(normalizarFuera)),
        otras: sinNulos(lista(p.otras).map(normalizarOtra)),
        mailchimp: sinNulos(lista(p.mailchimp).map(normalizarDeMailchimp)),
        baseAlcanzable: entero(p.base_alcanzable),
        efectivas: entero(p.efectivas),
      };
    })),
    sinPublicoMailchimp: sinNulos(lista(r.sin_publico_mailchimp).map(normalizarFuera)),
  };
}

export async function apiPlanDelEstudio(signal?: AbortSignal): Promise<PlanDelEstudio> {
  return normalizarPlanDelEstudio(await handle<unknown>(await apiFetch("/api/recopiladores/campaigns/conjunto", { headers: headers(), signal })));
}

export async function apiConciliarConMailchimp(asignaciones: Conciliacion[]): Promise<PlanDelEstudio> {
  const body = {
    asignaciones: asignaciones.map((a) => ({
      mc_id: a.mcId, uso: a.uso, campaign_id: a.campaignId ?? "", send_id: a.sendId ?? "", grupo: a.grupo ?? "",
    })),
  };
  return normalizarPlanDelEstudio(await handle<unknown>(await apiFetch("/api/recopiladores/campaigns/conjunto/conciliar", {
    method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(body),
  })));
}
