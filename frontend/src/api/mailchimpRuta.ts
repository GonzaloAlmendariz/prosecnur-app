// Correo › Entrega › Envío por Mailchimp: el estado del recorrido de una campaña (qué está hecho y qué falta),
// el remitente del proyecto, crear una audiencia y dejar que el formulario de Kobo acepte respuestas sin
// iniciar sesión. Backend: api/R/collection_mail_mailchimp_ruta.R y router_mail_ruta.R. Sin correos de
// participantes: solo conteos.

import { apiFetch, handle, headers } from "./core";
import { normalizarAnteriores, normalizarDiferencias, type BorradorAnterior, type DiferenciaDelBorrador } from "./mailchimpBorradores";
import { normalizarCuenta, type CuentaDeDestinatarios } from "./mailDestinatarios";
import { normalizarRevisionDeFormularioKobo, type RevisionDeFormularioKobo } from "./mailContactos";

type Registro = Record<string, unknown>;
const esRegistro = (v: unknown): v is Registro => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v : typeof v === "number" ? String(v) : "");
const numONulo = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};
const num = (v: unknown): number => numONulo(v) ?? 0;
const boolONulo = (v: unknown): boolean | null => (v === true ? true : v === false ? false : null);
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

export type EstadoEnMailchimp = "save" | "paused" | "schedule" | "sending" | "sent" | "borrado" | "desconocido";

export type BorradorRegistrado = {
  mailchimp_campaign_id: string;
  edit_url: string;
  subject: string;
  recipient_count: number | null;
  at: string;
  /** Se creó para otra etiqueta que la de hoy: no se dirige a la lista cargada ahora. */
  otra_etiqueta: boolean;
  /** En qué se diferencia del correo de hoy; vacío si está al día. */
  diferencias: DiferenciaDelBorrador[];
  /** Otros borradores de este envío que siguen en Mailchimp y se pueden enviar. */
  anteriores: BorradorAnterior[];
  /** Leído de Mailchimp al abrir la pestaña; null si no hay conexión. */
  mailchimp: { estado: EstadoEnMailchimp; send_time: string; emails_sent: number | null; revision: RevisionDeMailchimp | null } | null;
};

/**
 * Lo que Mailchimp revisa de un borrador antes de enviarlo (`GET /campaigns/{id}/send-checklist`), solo para un
 * borrador sin enviar: si está listo y sus avisos y errores, con el texto de Mailchimp. `null` si no se pudo leer.
 */
export type RevisionDeMailchimp = {
  listo: boolean;
  observaciones: { tipo: "warning" | "error"; titulo: string; detalle: string }[];
};

export type RevisionDelEnvio = {
  listo: boolean;
  errores: number | null;
  avisos: number | null;
  /** Los errores y avisos de la revisión, con su código y su detalle. */
  puntos: { code: string; status: "error" | "warning"; detail: string }[];
  /** Lo que impide subir la audiencia (lista, columnas, enlaces), con su detalle. */
  bloquea_audiencia: { code: string; detalle: string }[];
};

/**
 * A cuántas personas llega hoy el envío (`collection_mail_llega_a.R`): `lista` para la invitación, `lectura` para un
 * recordatorio según la última lectura de quién respondió; sin esa lectura (`sin_lectura`) o sin lista, sin cifra.
 */
export type LlegaA = { personas: number | null; segun: "lista" | "lectura" | "sin_lectura" | "sin_lista" };

export type EnvioDeLaRuta = {
  send_id: string;
  kind: string;
  label: string;
  date: string;
  /** Destinatarios declarados en el editor: `todos` en la invitación; en un recordatorio, `sin_respuesta`, `parcial` o `ambos`. */
  audience: string;
  /** Etiqueta de Mailchimp que el borrador deja fuera; vacía si va a todos. */
  excluye: string;
  revision: RevisionDelEnvio | null;
  borrador: BorradorRegistrado | null;
  /** Cuándo salió según la última lectura de Monitoreo (ISO), aunque aquí no quede su borrador; vacío si no consta. */
  enviado_at: string;
  llega_a: LlegaA;
};

/**
 * Personas que entraron a la lista cuando la invitación ya había salido (`collection_mail_ingresos.R`): no la recibieron.
 * `borrador` es la invitación para ellas, creada y todavía sin enviar.
 */
export type IngresosPorInvitar = {
  personas: number;
  /** De ellas, las que todavía no están en Mailchimp. */
  por_cargar: number;
  sin_borrador: number;
  borrador: { edit_url: string; estado: EstadoEnMailchimp; send_time: string; at: string; personas: number } | null;
};

export type CargaRegistrada = {
  list_id: string;
  tag: string;
  recipients: number;
  created: number;
  updated: number;
  failed: number;
  tagged: number;
  control: number;
  at: string;
};

export type Remitente = {
  from_name: string;
  reply_to: string;
  empresa: string;
  direccion: string;
  ciudad: string;
  pais: string;
};

export type AudienciaDeLaCuenta = { id: string; name: string; member_count: number | null };

export type EstadoDeLaRuta = {
  campaign_id: string;
  nombre: string;
  plataforma: string;
  etiqueta_publico: string;
  conexiones: {
    mailchimp: { conectado: boolean; masked: string; error: boolean };
    kobo: { conectado: boolean };
  };
  audiencia: {
    list_id: string;
    nombre: string | null;
    contactos: number | null;
    /** null si no se pudo saber (sin conexión o sin audiencia elegida). */
    existe: boolean | null;
    opciones: AudienciaDeLaCuenta[];
  };
  remitente: Remitente;
  /** null si no se pudieron leer de Mailchimp. */
  dominios: { dominio: string; verificado: boolean }[] | null;
  remitente_verificado: boolean | null;
  contactos: { importados: number; efectivos: number; con_enlace: number; respondieron: number | null; leido_en: string;
    /** Personas que suben a Mailchimp: los efectivos sin quienes tienen un motivo para quedar fuera. */
    se_cargan: number;
    /** Correos que están en dos públicos y nadie decidió cuál recibe. */
    sin_decidir: number;
    otro_publico: number;
    rechazaron: number;
  };
  /** De las filas importadas a quienes reciben la invitación; `null` sin lista. */
  cuenta: CuentaDeDestinatarios | null;
  encuesta: { plataforma: string; formulario: string; perfil: string; nombre: string; variable: string; url: string; survey_id: string };
  reglas: {
    control_activo: boolean;
    control_personas: number;
    control_etiqueta: string;
    control_desfasado: boolean;
    siempre_personas: number;
    reciben_invitacion: number;
  };
  carga: CargaRegistrada | null;
  carga_desfasada: boolean;
  envios: EnvioDeLaRuta[];
  /** Último día previsto del campo de este público (AAAA-MM-DD), del plan de Monitoreo; vacío sin plan. */
  cierre: string;
  /** `null` si la invitación no ha salido o todos los de la lista la recibieron. */
  ingresos: IngresosPorInvitar | null;
  aprobacion: { estado: string; aprobado_en: string } | null;
  prueba: unknown;
  /** `archivar`: el ajuste del estudio que se cambia en Seguimiento. */
  seguimiento: { tag: string; ultima_at: string; archivar: boolean };
};

const ESTADOS_MC: readonly EstadoEnMailchimp[] = ["save", "paused", "schedule", "sending", "sent", "borrado", "desconocido"];

/** Solo una dirección de Mailchimp se vuelve enlace. */
function deMailchimp(v: unknown): string {
  const url = str(v).trim();
  return /^https:\/\/[a-z0-9-]+\.admin\.mailchimp\.com\//i.test(url) ? url : "";
}

function normalizarBorrador(v: unknown): BorradorRegistrado | null {
  if (!esRegistro(v) || !str(v.mailchimp_campaign_id)) return null;
  const mc = esRegistro(v.mailchimp) ? v.mailchimp : null;
  const estado = mc ? str(mc.estado) : "";
  return {
    mailchimp_campaign_id: str(v.mailchimp_campaign_id),
    edit_url: deMailchimp(v.edit_url),
    subject: str(v.subject),
    recipient_count: numONulo(v.recipient_count),
    at: str(v.at),
    otra_etiqueta: v.otra_etiqueta === true,
    diferencias: normalizarDiferencias(v.diferencias),
    anteriores: normalizarAnteriores(v.anteriores),
    mailchimp: mc
      ? {
          estado: (ESTADOS_MC as readonly string[]).includes(estado) ? (estado as EstadoEnMailchimp) : "desconocido",
          send_time: str(mc.send_time),
          emails_sent: numONulo(mc.emails_sent),
          revision: normalizarRevisionDeMailchimp(mc.revision),
        }
      : null,
  };
}

function normalizarIngresos(v: unknown): IngresosPorInvitar | null {
  if (!esRegistro(v) || num(v.personas) < 1) return null;
  const b = esRegistro(v.borrador) && str(v.borrador.mailchimp_campaign_id) ? v.borrador : null;
  const estado = b ? str(b.estado) : "";
  return {
    personas: num(v.personas), por_cargar: num(v.por_cargar), sin_borrador: num(v.sin_borrador),
    borrador: b ? {
      edit_url: deMailchimp(b.edit_url),
      estado: (ESTADOS_MC as readonly string[]).includes(estado) ? (estado as EstadoEnMailchimp) : "desconocido",
      send_time: str(b.send_time), at: str(b.at), personas: num(b.personas),
    } : null,
  };
}

function normalizarRevisionDeMailchimp(v: unknown): RevisionDeMailchimp | null {
  if (!esRegistro(v)) return null;
  return {
    listo: v.listo === true,
    observaciones: lista(v.observaciones).filter(esRegistro).map((o) => ({
      tipo: str(o.tipo) === "error" ? "error" as const : "warning" as const,
      titulo: str(o.titulo),
      detalle: str(o.detalle),
    })).filter((o) => o.titulo || o.detalle),
  };
}

function normalizarRevision(v: unknown): RevisionDelEnvio | null {
  if (!esRegistro(v)) return null;
  return {
    listo: v.listo === true,
    errores: numONulo(v.errores),
    avisos: numONulo(v.avisos),
    puntos: lista(v.puntos).filter(esRegistro).map((c) => ({ code: str(c.code), status: str(c.status) === "error" ? "error" : "warning", detail: str(c.detail) })),
    bloquea_audiencia: lista(v.bloquea_audiencia).filter(esRegistro).map((c) => ({ code: str(c.code), detalle: str(c.detalle) })),
  };
}

const SEGUN: readonly LlegaA["segun"][] = ["lista", "lectura", "sin_lectura", "sin_lista"];

function normalizarLlegaA(v: unknown): LlegaA {
  if (!esRegistro(v)) return { personas: null, segun: "sin_lista" };
  const segun = (SEGUN as readonly string[]).includes(str(v.segun)) ? (str(v.segun) as LlegaA["segun"]) : "sin_lista";
  return { personas: numONulo(v.personas), segun };
}

export function normalizarRemitente(v: unknown): Remitente {
  const r = esRegistro(v) ? v : {};
  return {
    from_name: str(r.from_name),
    reply_to: str(r.reply_to),
    empresa: str(r.empresa),
    direccion: str(r.direccion),
    ciudad: str(r.ciudad),
    pais: str(r.pais) || "PE",
  };
}

export function normalizarEstadoDeLaRuta(raw: unknown): EstadoDeLaRuta {
  const r = esRegistro(raw) ? raw : {};
  const cx = esRegistro(r.conexiones) ? r.conexiones : {};
  const mc = esRegistro(cx.mailchimp) ? cx.mailchimp : {};
  const kb = esRegistro(cx.kobo) ? cx.kobo : {};
  const au = esRegistro(r.audiencia) ? r.audiencia : {};
  const co = esRegistro(r.contactos) ? r.contactos : {};
  const en = esRegistro(r.encuesta) ? r.encuesta : {};
  const re = esRegistro(r.reglas) ? r.reglas : {};
  // Sin carga, el backend manda `{}` (NULL de R): solo cuenta una carga con su audiencia.
  const ca = esRegistro(r.carga) && str(r.carga.list_id) ? r.carga : null;
  const ap = esRegistro(r.aprobacion) ? r.aprobacion : null;
  const se = esRegistro(r.seguimiento) ? r.seguimiento : {};
  return {
    campaign_id: str(r.campaign_id),
    nombre: str(r.nombre),
    plataforma: str(r.plataforma),
    etiqueta_publico: str(r.etiqueta_publico),
    conexiones: {
      mailchimp: { conectado: mc.conectado === true, masked: str(mc.masked), error: mc.error === true },
      kobo: { conectado: kb.conectado === true },
    },
    audiencia: {
      list_id: str(au.list_id),
      nombre: str(au.nombre) || null,
      contactos: numONulo(au.contactos),
      existe: boolONulo(au.existe),
      opciones: lista(au.opciones).filter(esRegistro).map((a) => ({ id: str(a.id), name: str(a.name), member_count: numONulo(a.member_count) }))
        .filter((a) => a.id),
    },
    remitente: normalizarRemitente(r.remitente),
    dominios: Array.isArray(r.dominios)
      ? r.dominios.filter(esRegistro).map((d) => ({ dominio: str(d.dominio), verificado: d.verificado === true }))
      : null,
    remitente_verificado: boolONulo(r.remitente_verificado),
    contactos: {
      importados: num(co.importados),
      efectivos: num(co.efectivos),
      con_enlace: num(co.con_enlace),
      respondieron: numONulo(co.respondieron),
      leido_en: str(co.leido_en),
      se_cargan: numONulo(co.se_cargan) ?? num(co.efectivos),
      sin_decidir: num(co.sin_decidir),
      otro_publico: num(co.otro_publico),
      rechazaron: num(co.rechazaron),
    },
    cuenta: normalizarCuenta(r.cuenta),
    encuesta: {
      plataforma: str(en.plataforma),
      formulario: str(en.formulario),
      perfil: str(en.perfil),
      nombre: str(en.nombre),
      variable: str(en.variable),
      url: str(en.url),
      survey_id: str(en.survey_id),
    },
    reglas: {
      control_activo: re.control_activo === true,
      control_personas: num(re.control_personas),
      control_etiqueta: str(re.control_etiqueta),
      control_desfasado: re.control_desfasado === true,
      siempre_personas: num(re.siempre_personas),
      reciben_invitacion: num(re.reciben_invitacion),
    },
    carga: ca
      ? {
          list_id: str(ca.list_id), tag: str(ca.tag), recipients: num(ca.recipients), created: num(ca.created),
          updated: num(ca.updated), failed: num(ca.failed), tagged: num(ca.tagged), control: num(ca.control), at: str(ca.at),
        }
      : null,
    carga_desfasada: r.carga_desfasada === true,
    envios: lista(r.envios).filter(esRegistro).map((e) => ({
      send_id: str(e.send_id),
      kind: str(e.kind),
      label: str(e.label),
      date: str(e.date),
      audience: str(e.audience) || (str(e.kind) === "recordatorio" ? "sin_respuesta" : "todos"),
      excluye: str(e.excluye),
      revision: normalizarRevision(e.revision),
      borrador: normalizarBorrador(e.borrador),
      enviado_at: str(e.enviado_at),
      llega_a: normalizarLlegaA(e.llega_a),
    })),
    cierre: str(r.cierre),
    ingresos: normalizarIngresos(r.ingresos),
    aprobacion: ap ? { estado: str(ap.estado), aprobado_en: str(ap.aprobado_en) } : null,
    prueba: r.prueba ?? null,
    seguimiento: { tag: str(se.tag) || "Respondió", ultima_at: str(se.ultima_at), archivar: se.archivar === true },
  };
}

const BASE = "/api/recopiladores/mail-sync";

const conCuerpo = (method: "POST" | "PUT", url: string, body: unknown) => apiFetch(url, {
  method,
  headers: headers({ "Content-Type": "application/json" }),
  body: JSON.stringify(body),
});

export async function apiEstadoDeLaRuta(campaignId: string, signal?: AbortSignal): Promise<EstadoDeLaRuta> {
  const q = new URLSearchParams({ campaign_id: campaignId });
  return normalizarEstadoDeLaRuta(await handle<unknown>(await apiFetch(`${BASE}/ruta?${q.toString()}`, { headers: headers(), signal })));
}

export async function apiGuardarRemitente(cambio: Partial<Remitente>): Promise<Remitente> {
  const r = await handle<unknown>(await conCuerpo("PUT", `${BASE}/remitente`, cambio));
  return normalizarRemitente(esRegistro(r) ? r.remitente : null);
}

/** Crea la invitación para quienes entraron a la lista después, o suma a quienes falten a la que no ha salido. */
export async function apiInvitarIngresos(input: { campaign_id: string; list_id: string }): Promise<void> {
  await handle<unknown>(await conCuerpo("POST", `${BASE}/ingresos`, input));
}

export async function apiCrearAudiencia(input: { nombre: string } & Partial<Remitente>): Promise<AudienciaDeLaCuenta> {
  const r = await handle<unknown>(await conCuerpo("POST", `${BASE}/audiences`, input));
  const a = esRegistro(r) && esRegistro(r.audiencia) ? r.audiencia : {};
  const id = str(a.id);
  if (!id) throw new Error("Mailchimp no devolvió la audiencia creada. Revisa en Mailchimp si quedó y elígela.");
  return { id, name: str(a.name), member_count: numONulo(a.member_count) };
}

export async function apiPermitirRespuestasSinSesion(input: { formulario: string; perfil: string; variable: string }): Promise<RevisionDeFormularioKobo> {
  return normalizarRevisionDeFormularioKobo(await handle<unknown>(await conCuerpo("POST", "/api/recopiladores/mail-contacts/kobo-anonimo", input)));
}
