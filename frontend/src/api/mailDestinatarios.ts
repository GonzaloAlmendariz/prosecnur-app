// mailDestinatarios.ts: de las filas de la lista a quienes reciben la invitación, la ficha de una persona y a quién no se
// escribe más (motor: collection_mail_cuenta.R, collection_mail_persona.R y collection_mail_no_contactar.R).
//
//   GET mail-contacts/persona?campaign_id=&fila=   la ficha: enlace, respuesta y envíos de una fila de la lista
//   PUT mail-contacts/no-contactar                 {campaign_id, correos, motivo}; motivo vacío vuelve a permitir
//
// La cuenta llega dentro de la lista, las reglas y la ruta de Mailchimp: las tres leen la misma función del motor.
// Privacidad: la ficha trae el correo y el enlace de una persona. Vive en memoria mientras está abierta.

import { apiFetch, handle, headers } from "./core";

/** Renglones de una fila de la lista, en el orden en que se leen. */
export const RENGLONES = [
  "reciben", "sin_correo", "correo_invalido", "repetidos", "no_contactar", "sin_decidir", "otro_publico", "rechazo", "ya_respondio", "control",
] as const;
export type Renglon = (typeof RENGLONES)[number];

/** La suma de los renglones es `importados`. */
export type CuentaDeDestinatarios = { importados: number } & Record<Renglon, number>;

export const MOTIVOS_NO_CONTACTAR = {
  pidio_no_recibir: "Pidió no recibir correos",
  no_participa: "No quiere participar",
  correo_ajeno: "El correo es de otra persona",
  fuera_de_poblacion: "No pertenece a la población",
} as const;
export type MotivoNoContactar = keyof typeof MOTIVOS_NO_CONTACTAR;

export type EnvioDeLaPersona = {
  envio: string;
  enviado_at: string;
  entrega: "entregado" | "rebote" | "rebote_temporal";
  abrio: boolean;
  clic: boolean;
  baja: boolean;
};

export type FichaDePersona = {
  fila: number;
  correo: string;
  nombre: string;
  renglon: Renglon | null;
  no_contactar: { motivo: MotivoNoContactar; en: string } | null;
  codigo: string;
  /** Su enlace personal; vacío si todavía no se generó. */
  enlace: string;
  /** `null`: todavía no se leyó quién respondió. */
  respondio: boolean | null;
  a_medias: boolean;
  respondio_en: string;
  envios: EnvioDeLaPersona[];
  /** Cuándo leyó Monitoreo los envíos de Mailchimp; vacío si nunca. */
  envios_leidos_en: string;
};

export type NoContactarGuardado = { personas: number; campanas: number; en_mailchimp: number; previas: { correo: string; motivo: MotivoNoContactar }[] };

type Registro = Record<string, unknown>;
const esRegistro = (v: unknown): v is Registro => typeof v === "object" && v !== null && !Array.isArray(v);
const uno = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);
const texto = (v: unknown): string => {
  const x = uno(v);
  return typeof x === "string" ? x : typeof x === "number" && Number.isFinite(x) ? String(x) : "";
};
const entero = (v: unknown): number => {
  const n = Number(texto(v));
  return Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
};
const si = (v: unknown): boolean => uno(v) === true;
const registros = (v: unknown): Registro[] => (Array.isArray(v) ? v.filter(esRegistro) : []);

export const renglonDe = (v: unknown): Renglon | null => RENGLONES.find((r) => r === texto(v)) ?? null;
export const motivoDe = (v: unknown): MotivoNoContactar | null => {
  const t = texto(v);
  return Object.prototype.hasOwnProperty.call(MOTIVOS_NO_CONTACTAR, t) ? (t as MotivoNoContactar) : null;
};

/** `null` si la campaña no tiene lista o el motor no mandó la cuenta. */
export function normalizarCuenta(v: unknown): CuentaDeDestinatarios | null {
  if (!esRegistro(v) || !("reciben" in v)) return null;
  const renglones = Object.fromEntries(RENGLONES.map((r) => [r, entero(v[r])])) as Record<Renglon, number>;
  return { importados: entero(v.importados), ...renglones };
}

export function normalizarFicha(v: unknown): FichaDePersona {
  const r = esRegistro(v) ? v : {};
  const marca = esRegistro(r.no_contactar) ? r.no_contactar : null;
  const motivo = marca ? motivoDe(marca.motivo) : null;
  const respondio = uno(r.respondio);
  return {
    fila: entero(r.fila),
    correo: texto(r.correo),
    nombre: texto(r.nombre),
    renglon: renglonDe(r.renglon),
    no_contactar: marca && motivo ? { motivo, en: texto(marca.en) } : null,
    codigo: texto(r.codigo),
    enlace: texto(r.enlace),
    respondio: typeof respondio === "boolean" ? respondio : null,
    a_medias: si(r.a_medias),
    respondio_en: texto(r.respondio_en),
    envios: registros(r.envios).map((e) => {
      const entrega = texto(e.entrega);
      return {
        envio: texto(e.envio),
        enviado_at: texto(e.enviado_at),
        entrega: entrega === "rebote" || entrega === "rebote_temporal" ? entrega : "entregado",
        abrio: si(e.abrio),
        clic: si(e.clic),
        baja: si(e.baja),
      };
    }),
    envios_leidos_en: texto(r.envios_leidos_en),
  };
}

export function normalizarNoContactar(v: unknown): NoContactarGuardado {
  const r = esRegistro(v) ? v : {};
  return {
    personas: entero(r.personas),
    campanas: entero(r.campanas),
    en_mailchimp: entero(r.en_mailchimp),
    previas: registros(r.previas).flatMap((p) => {
      const motivo = motivoDe(p.motivo);
      return motivo ? [{ correo: texto(p.correo), motivo }] : [];
    }),
  };
}

const BASE = "/api/recopiladores/mail-contacts";

export async function apiFichaDePersona(campaignId: string, fila: number, signal?: AbortSignal): Promise<FichaDePersona> {
  const q = new URLSearchParams({ campaign_id: campaignId, fila: String(fila) });
  return normalizarFicha(await handle<unknown>(await apiFetch(`${BASE}/persona?${q.toString()}`, { headers: headers(), signal })));
}

/** Con `motivo` nulo se les vuelve a escribir. */
export async function apiNoContactar(campaignId: string, correos: readonly string[], motivo: MotivoNoContactar | null): Promise<NoContactarGuardado> {
  const res = await apiFetch(`${BASE}/no-contactar`, {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ campaign_id: campaignId, correos: [...correos], motivo: motivo ?? "" }),
  });
  return normalizarNoContactar(await handle<unknown>(res));
}
