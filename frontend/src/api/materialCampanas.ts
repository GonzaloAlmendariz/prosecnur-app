// materialCampanas.ts — registro de campañas de Material de campo (ADR 0111).
//
// Contrato `material_campaigns/v1`, bajo /api/recopiladores/:
//   GET  campaigns       lista de campañas del proyecto y qué tipos se pueden crear
//   POST campaigns       crea una campaña (`correo` delega en mail-campaigns)
//   PUT  campaigns/meta  renombra, cambia actor o plataforma, archiva o reabre
//
// La campaña es la entidad de primer nivel del módulo. Su id es `<tipo>.<ref>`:
// `aulas.principal` para el plan de aulas, `correo.<campaign_id>` para cada
// correo. Las campañas de correo se proyectan de `mail_campaigns`, que sigue
// siendo su única fuente; los endpoints `mail-*` no cambian.
//
// **Backend sin registro.** Un backend anterior a ff91e3baf no tiene esta ruta:
// las llamadas devuelven `null` (un 404 de RUTA, no un 404 de campaña) y quien
// las llama deriva la lista de lo que ya existe como respaldo: ver
// `features/recopiladores/campanas/derivacionTemporal.ts`.
//
// Notas del contrato real: el POST de correo exige `expected_state_revision`;
// aulas compara `expected_registry_revision` (opcional) y su 409 es
// `E_COLLECTION_CAMPAIGN_STALE`, el de correo sigue siendo
// `E_COLLECTION_STATE_STALE`. El GET trae también las archivadas.
//
// Normalización defensiva: R serializa un vector de largo uno como escalar y
// una lista vacía con nombres como `{}`. Una campaña con un id o un tipo que
// esta versión no conoce se descarta, no se inventa.

import { MAIL_PLATFORMS, type MailPlatform } from "./materialMail";
import { ApiError, apiFetch, handle, headers } from "./core";

export const MATERIAL_CAMPANAS_SCHEMA = "material_campaigns/v1";

export const TIPOS_DE_CAMPANA = ["aulas", "territorial", "correo", "telefonica", "supervision"] as const;
export type TipoDeCampana = (typeof TIPOS_DE_CAMPANA)[number];

/** `^(aulas|territorial|correo|telefonica|supervision)\.[a-z0-9][a-z0-9-]{0,39}$` (ADR 0111 §4; P10; ADR 0125 A3). */
export const ID_DE_CAMPANA_RE = /^(aulas|territorial|correo|telefonica|supervision)\.[a-z0-9][a-z0-9-]{0,39}$/;

export type EstadoCampanaAulas = {
  tipo: "aulas";
  unidades: number;
  titulares: number;
  con_enlace: number;
  /** `collection_deployment/v1`: `draft`, `prepared`, `handed_off`, `stale`… o `""`. */
  deployment_status: string;
  plan_desfasado: boolean;
};

export type EnvioDeCampana = {
  send_id: string;
  label: string;
  /** ISO de la última exportación del envío, o `null` si nunca se exportó. */
  last_export_at: string | null;
  /** Por qué plataforma salió esa exportación, o `null`. */
  last_export_platform: MailPlatform | null;
  /** ISO de cuándo se creó su borrador en Mailchimp desde Entrega, o `null` si no tiene. */
  borrador_at: string | null;
  /** ISO de cuándo Mailchimp lo envió según la última lectura de Monitoreo, o `null` (ausente en backends viejos). */
  enviado_at?: string | null;
};

export type EstadoCampanaCorreo = {
  tipo: "correo";
  platform: MailPlatform;
  envios: number;
  bloques: number;
  recipients_loaded: boolean;
  envios_detalle: EnvioDeCampana[];
  /** Rondas que Mailchimp envió fuera del plan de la app (por la etiqueta del público); 0 en backends viejos. */
  rondas_mailchimp?: number;
  /** Día (AAAA-MM-DD) de la última de esas rondas, o `null`. */
  ultima_ronda_mailchimp?: string | null;
};

/** La campaña territorial (ADR 0118): la foto que envió Hojas de ruta en su fase. */
export type EstadoCampanaTerritorial = {
  tipo: "territorial";
  /** `cuotas` trae zonas y entrevistas y deja titulares y reemplazos en cero; `ump`, al revés. Ausente en registros viejos. */
  kind?: "cuotas" | "ump";
  titulares: number;
  reemplazos: number;
  zonas?: number;
  entrevistas?: number;
  /** La muestra viva de la fase ya no es la enviada (o la foto ya no está). */
  stale: boolean;
  /** ISO del envío, o `null` si la foto no está. */
  enviado_at: string | null;
  /** `pilot` o `field`: fijada al crear la campaña (`ref.fase`). */
  fase: "pilot" | "field";
};

/** La campaña telefónica (P10): sólo su configuración; el listado vive en el archivo del operativo. */
export type EstadoCampanaTelefonica = {
  tipo: "telefonica";
  muestra: number;
  backup: number;
  casos: number;
  llave: string;
  configurada: boolean;
};

/** La supervisión de un lote de Monitoreo (ADR 0125 A3): cuántos casos trae y si el lote sigue en Monitoreo. */
export type EstadoCampanaSupervision = {
  tipo: "supervision";
  lote_id: string;
  casos: number;
  /** Monitoreo borró o rehízo el lote: la campaña ya no tiene de dónde armar la base. */
  sin_lote: boolean;
  criterio: string;
};

export type EstadoCampana = EstadoCampanaAulas | EstadoCampanaCorreo | EstadoCampanaTerritorial | EstadoCampanaTelefonica | EstadoCampanaSupervision;

export type CampanaMaterial = {
  id: string;
  tipo: TipoDeCampana;
  name: string;
  actor: string;
  created_at: string | null;
  archived: boolean;
  /** `false`: proyectada de un estado anterior al registro, todavía sin escribir. */
  persisted: boolean;
  /** Lo que la campaña nombra en su fuente: `principal`, el `campaign_id` del correo. */
  ref: string;
  /** `null` cuando la respuesta no trae estado (o no es de un tipo conocido). */
  estado: EstadoCampana | null;
  /** ADR 0122 P2: el Planner declara perfiles y este tipo no es de ellos. Se abre igual. */
  fuera_del_estudio?: boolean;
  /** ADR 0125 A4: "acreditacion" si se creó en un estudio de acreditación. */
  proposito?: "acreditacion" | null;
  /** ADR 0125 §5: de qué público y ronda es, y de qué campaña viene. */
  relacion?: RelacionDeCampana | null;
  /** Secciones que el analista marcó como cerradas (claves de sección del tipo de campaña). */
  secciones_cerradas?: string[];
  /** Lo que Monitoreo ya leyó del campo de esta campaña; sin entrevistas ni llamadas no viene. */
  en_campo?: CampoDeCampana;
};

export type CampoDeCampana = {
  actual: number;
  /** 0 sin meta. */
  total: number;
  unidad: "entrevistas" | "respuestas" | "llamadas";
  corte: string;
};

export type DisponibilidadDeTipo = {
  tipo: TipoDeCampana;
  disponible: boolean;
  /** Por qué no se puede crear, en el idioma de quien la usa. */
  motivo: string | null;
  /** ADR 0122 P2: `false` si el Planner declaró perfiles y este tipo no es de ellos. */
  del_estudio?: boolean;
  /** Sólo supervisión (ADR 0125 A3): los lotes de Monitoreo que todavía no tienen su campaña. */
  lotes_libres?: LoteDeSupervision[];
  /** Telefónica y correo en acreditación (ADR 0125 §5, ADR 0161): las rondas de cada público que todavía no tienen su campaña. */
  rondas_libres?: RondaLibre[];
};

export type RondaLibre = { publico: string; etiqueta: string; ronda: number; id: string; viene_de: string | null };
export type RelacionDeCampana = { publico: string | null; ronda: number | null; viene_de: string | null };

export type LoteDeSupervision = { lote_id: string; criterio: string; casos: number; creado_en: string | null };

export type RegistroDeCampanas = {
  schema: typeof MATERIAL_CAMPANAS_SCHEMA;
  registry_revision: number | null;
  state_revision: number | null;
  campaigns: CampanaMaterial[];
  tipos: DisponibilidadDeTipo[];
};

export type EscrituraDeCampana = {
  campaign: CampanaMaterial;
  registry_revision: number | null;
  state_revision: number | null;
};

// ---- normalización ------------------------------------------------------------

type Registro = Record<string, unknown>;

function esRegistro(valor: unknown): valor is Registro {
  return Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
}

function texto(valor: unknown): string {
  if (Array.isArray(valor) && valor.length === 1) return texto(valor[0]);
  if (typeof valor === "string") return valor;
  if (typeof valor === "number" && Number.isFinite(valor)) return String(valor);
  return "";
}

function textoONulo(valor: unknown): string | null {
  const t = texto(valor).trim();
  return t ? t : null;
}

function entero(valor: unknown, porDefecto = 0): number {
  if (Array.isArray(valor) && valor.length === 1) return entero(valor[0], porDefecto);
  const n = typeof valor === "number" ? valor : typeof valor === "string" ? Number(valor) : Number.NaN;
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : porDefecto;
}

function enteroONulo(valor: unknown): number | null {
  if (Array.isArray(valor) && valor.length === 1) return enteroONulo(valor[0]);
  const n = typeof valor === "number" ? valor : typeof valor === "string" && valor.trim() ? Number(valor) : Number.NaN;
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function logico(valor: unknown): boolean {
  if (Array.isArray(valor)) return valor.length > 0 && logico(valor[0]);
  return valor === true || valor === "true" || valor === 1;
}

function lista(valor: unknown): unknown[] {
  if (Array.isArray(valor)) return valor;
  return esRegistro(valor) ? [valor] : [];
}

export function esTipoDeCampana(valor: unknown): valor is TipoDeCampana {
  return typeof valor === "string" && (TIPOS_DE_CAMPANA as readonly string[]).includes(valor);
}

function normalizarEnvio(valor: unknown): EnvioDeCampana | null {
  if (!esRegistro(valor)) return null;
  const send_id = texto(valor.send_id).trim();
  if (!send_id) return null;
  const plataforma = texto(valor.last_export_platform);
  return {
    send_id,
    label: texto(valor.label).trim() || send_id,
    last_export_at: textoONulo(valor.last_export_at),
    last_export_platform: (MAIL_PLATFORMS as readonly string[]).includes(plataforma) ? (plataforma as MailPlatform) : null,
    borrador_at: textoONulo(valor.borrador_at),
    enviado_at: textoONulo(valor.enviado_at),
  };
}

function normalizarEstado(tipo: TipoDeCampana, valor: unknown, ref?: unknown): EstadoCampana | null {
  if (!esRegistro(valor)) return null;
  if (tipo === "territorial") {
    const fase = esRegistro(ref) ? texto(ref.fase) : "";
    const kind = texto(valor.kind);
    return {
      tipo,
      ...(kind === "cuotas" || kind === "ump" ? { kind } : {}),
      titulares: entero(valor.titulares),
      reemplazos: entero(valor.reemplazos),
      ...(kind === "cuotas" ? { zonas: entero(valor.zonas), entrevistas: entero(valor.entrevistas) } : {}),
      stale: logico(valor.stale),
      enviado_at: textoONulo(valor.enviado_at),
      fase: fase === "pilot" ? "pilot" : "field",
    };
  }
  if (tipo === "telefonica") {
    return {
      tipo,
      muestra: entero(valor.muestra),
      backup: entero(valor.backup),
      casos: entero(valor.casos),
      llave: texto(valor.llave).trim(),
      configurada: logico(valor.configurada),
    };
  }
  if (tipo === "supervision") {
    return {
      tipo,
      lote_id: texto(valor.lote_id).trim(),
      casos: entero(valor.casos),
      sin_lote: logico(valor.sin_lote),
      criterio: texto(valor.criterio).trim(),
    };
  }
  if (tipo === "aulas") {
    return {
      tipo,
      unidades: entero(valor.unidades),
      titulares: entero(valor.titulares),
      con_enlace: entero(valor.con_enlace),
      deployment_status: texto(valor.deployment_status).trim(),
      plan_desfasado: logico(valor.plan_desfasado),
    };
  }
  if (tipo === "correo") {
    const plataforma = texto(valor.platform);
    return {
      tipo,
      platform: (MAIL_PLATFORMS as readonly string[]).includes(plataforma) ? (plataforma as MailPlatform) : "mailchimp",
      envios: entero(valor.envios),
      bloques: entero(valor.bloques),
      recipients_loaded: logico(valor.recipients_loaded),
      envios_detalle: lista(valor.envios_detalle).map(normalizarEnvio).filter((e): e is EnvioDeCampana => e !== null),
      ...(valor.rondas_mailchimp !== undefined
        ? { rondas_mailchimp: entero(valor.rondas_mailchimp), ultima_ronda_mailchimp: textoONulo(valor.ultima_ronda_mailchimp) }
        : {}),
    };
  }
  return null;
}

/**
 * `ref` llega como objeto (`{store, campaign_id}` o `{store, plan_id}`); lo que
 * la UI necesita es el nombre en su fuente: el `campaign_id` del correo o lo
 * que sigue al tipo en el id.
 */
function refDe(valor: unknown, id: string, tipo: TipoDeCampana): string {
  if (esRegistro(valor)) {
    const cid = texto(valor.campaign_id).trim();
    if (cid) return cid;
  } else {
    const plano = texto(valor).trim();
    if (plano) return plano;
  }
  return id.slice(tipo.length + 1);
}

/** Un vector de claves: R manda un escalar cuando hay una sola y `{}` cuando no hay ninguna. */
export function seccionesCerradasDe(valor: unknown): string[] {
  const items = Array.isArray(valor) ? valor : typeof valor === "string" ? [valor] : [];
  return [...new Set(items.map((x) => texto(x).trim()).filter(Boolean))];
}

function campoDe(valor: unknown): CampoDeCampana | undefined {
  if (!esRegistro(valor)) return undefined;
  const unidad = texto(valor.unidad).trim();
  const actual = entero(valor.actual);
  if (!actual || (unidad !== "entrevistas" && unidad !== "respuestas" && unidad !== "llamadas")) return undefined;
  return { actual, total: entero(valor.total), unidad, corte: texto(valor.corte).trim() };
}

export function normalizarCampana(valor: unknown): CampanaMaterial | null {
  if (!esRegistro(valor)) return null;
  const id = texto(valor.id).trim();
  const tipo = texto(valor.tipo).trim();
  if (!ID_DE_CAMPANA_RE.test(id) || !esTipoDeCampana(tipo) || !id.startsWith(`${tipo}.`)) return null;
  return {
    id,
    tipo,
    name: texto(valor.name).trim() || id,
    actor: texto(valor.actor).trim(),
    created_at: textoONulo(valor.created_at),
    archived: logico(valor.archived),
    persisted: logico(valor.persisted),
    ref: refDe(valor.ref, id, tipo),
    estado: normalizarEstado(tipo, valor.estado, valor.ref),
    fuera_del_estudio: logico(valor.fuera_del_estudio),
    proposito: texto(valor.proposito).trim() === "acreditacion" ? "acreditacion" : null,
    // Sin la clave el backend no registra cierres: se queda sin dato y la lista no pinta check.
    secciones_cerradas: valor.secciones_cerradas === undefined ? undefined : seccionesCerradasDe(valor.secciones_cerradas),
    en_campo: campoDe(valor.en_campo),
    relacion: esRegistro(valor.relacion)
      ? { publico: textoONulo(valor.relacion.publico), ronda: valor.relacion.ronda == null ? null : entero(valor.relacion.ronda), viene_de: textoONulo(valor.relacion.viene_de) }
      : null,
  };
}

/**
 * El motivo en el idioma de quien lo lee: sin la referencia interna del plan
 * que lo decidió («… de Hojas de ruta (E2)» → «… de Hojas de ruta»).
 */
export function motivoSinCodigo(motivo: string | null): string | null {
  if (!motivo) return motivo;
  const limpio = motivo.replace(/\s*\((?:[A-Z]\d+[a-z]?)(?:\s*[,;·]\s*[A-Z]\d+[a-z]?)*\)/g, "").replace(/\s{2,}/g, " ").trim();
  return limpio || null;
}

function normalizarTipo(valor: unknown): DisponibilidadDeTipo | null {
  if (!esRegistro(valor)) return null;
  const tipo = texto(valor.tipo).trim();
  if (!esTipoDeCampana(tipo)) return null;
  const disponible = logico(valor.disponible);
  // Sin el campo (backend anterior) el tipo es del estudio.
  const delEstudio = valor.del_estudio == null ? true : logico(valor.del_estudio);
  const base: DisponibilidadDeTipo = { tipo, disponible, motivo: disponible ? null : motivoSinCodigo(textoONulo(valor.motivo)), del_estudio: delEstudio };
  if ((tipo === "telefonica" || tipo === "correo") && valor.rondas_libres != null) {
    const rondas_libres = lista(valor.rondas_libres).filter(esRegistro)
      .map((r) => ({ publico: texto(r.publico).trim(), etiqueta: texto(r.etiqueta).trim() || texto(r.publico).trim(), ronda: entero(r.ronda), id: texto(r.id).trim(), viene_de: textoONulo(r.viene_de) }))
      .filter((r) => r.publico && r.id);
    return { ...base, rondas_libres };
  }
  if (tipo !== "supervision") return base;
  const lotes_libres = lista(valor.lotes_libres).filter(esRegistro)
    .map((l) => ({ lote_id: texto(l.lote_id).trim(), criterio: texto(l.criterio).trim(), casos: entero(l.casos), creado_en: textoONulo(l.creado_en) }))
    .filter((l) => l.lote_id);
  return { ...base, lotes_libres };
}

export function normalizarRegistroDeCampanas(valor: unknown): RegistroDeCampanas {
  if (!esRegistro(valor)) throw new Error("El backend devolvió un registro de campañas inválido.");
  const vistas = new Set<string>();
  const campaigns: CampanaMaterial[] = [];
  for (const crudo of lista(valor.campaigns)) {
    const campana = normalizarCampana(crudo);
    if (!campana || vistas.has(campana.id)) continue;
    vistas.add(campana.id);
    campaigns.push(campana);
  }
  const porTipo = new Map<TipoDeCampana, DisponibilidadDeTipo>();
  for (const crudo of lista(valor.tipos)) {
    const tipo = normalizarTipo(crudo);
    if (tipo && !porTipo.has(tipo.tipo)) porTipo.set(tipo.tipo, tipo);
  }
  return {
    schema: MATERIAL_CAMPANAS_SCHEMA,
    registry_revision: enteroONulo(valor.registry_revision),
    state_revision: enteroONulo(valor.state_revision),
    campaigns,
    // Los tres tipos, siempre y en orden; uno que no viene no se puede crear.
    tipos: TIPOS_DE_CAMPANA.map((tipo) => porTipo.get(tipo) ?? { tipo, disponible: false, motivo: null }),
  };
}

export function normalizarEscrituraDeCampana(valor: unknown): EscrituraDeCampana {
  const campaign = esRegistro(valor) ? normalizarCampana(valor.campaign) : null;
  if (!esRegistro(valor) || !campaign) throw new Error("El backend devolvió una campaña inválida.");
  return {
    campaign,
    registry_revision: enteroONulo(valor.registry_revision),
    state_revision: enteroONulo(valor.state_revision),
  };
}

/**
 * `facts["material-campo"].campaigns` del inicio del proyecto (ADR 0111 §9):
 * `{id, tipo, name, archived, resumen}`, donde `resumen` tiene la forma de
 * `estado`. Un backend anterior no lo manda: se lee como `undefined`.
 */
export function normalizarCampanasDelInicio(valor: unknown): CampanaMaterial[] | undefined {
  if (valor === undefined || valor === null) return undefined;
  const salida: CampanaMaterial[] = [];
  for (const crudo of lista(valor)) {
    if (!esRegistro(crudo)) continue;
    const campana = normalizarCampana({ ...crudo, estado: crudo.estado ?? crudo.resumen });
    if (campana) salida.push(campana);
  }
  return salida;
}

// ---- API ----------------------------------------------------------------------

const BASE = "/api/recopiladores/campaigns";

/**
 * ¿El backend no tiene la RUTA? Un 404 de campaña inexistente trae su código
 * `E_COLLECTION_CAMPAIGN_*` y es un error de verdad; un 404/405 sin él es una
 * versión del backend que todavía no publica el registro.
 */
async function rutaAusente(res: Response): Promise<boolean> {
  if (res.status !== 404 && res.status !== 405) return false;
  const crudo = await res.clone().text().catch(() => "");
  let codigo = "";
  try {
    const cuerpo: unknown = crudo.trim() ? JSON.parse(crudo) : null;
    if (esRegistro(cuerpo)) {
      const error = esRegistro(cuerpo.error) ? cuerpo.error : null;
      codigo = texto(error?.code ?? cuerpo.code);
    }
  } catch {
    codigo = "";
  }
  return !codigo.startsWith("E_COLLECTION_CAMPAIGN");
}

/** El registro, o `null` si este backend todavía no lo publica. */
export async function apiMaterialCampanas(): Promise<RegistroDeCampanas | null> {
  const res = await apiFetch(BASE, { headers: headers() });
  if (await rutaAusente(res)) return null;
  return normalizarRegistroDeCampanas(await handle<unknown>(res));
}

export type NuevaCampana = {
  tipo: TipoDeCampana;
  name: string;
  actor?: string;
  platform?: MailPlatform;
  preset_id?: string | null;
  import_id?: string | null;
  /** Sólo territorial: de qué fase de Hojas de ruta se lee la foto. */
  fase?: "pilot" | "field";
  /** Sólo supervisión: el lote de Monitoreo que se supervisa. */
  lote?: string;
  /** Sólo telefónica en acreditación: el público y la ronda del Modelo. */
  publico?: string;
  ronda?: number;
  expected_state_revision?: number | null;
  expected_registry_revision?: number | null;
};

function cuerpoSinVacios(entrada: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(entrada).filter(([, v]) => v !== undefined && v !== null && v !== ""));
}

function json(method: string, body: Record<string, unknown>): RequestInit {
  return { method, headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(body) };
}

/** Crea una campaña; `null` si este backend todavía no publica el registro. */
export async function apiMaterialCampanaCrear(entrada: NuevaCampana): Promise<EscrituraDeCampana | null> {
  const res = await apiFetch(BASE, json("POST", cuerpoSinVacios(entrada)));
  if (await rutaAusente(res)) return null;
  return normalizarEscrituraDeCampana(await handle<unknown>(res));
}

export type CambioDeCampana = {
  id: string;
  name?: string;
  actor?: string;
  platform?: MailPlatform;
  archived?: boolean;
  expected_state_revision?: number | null;
  expected_registry_revision?: number | null;
};

/** Renombra, cambia actor o plataforma, archiva o reabre; `null` sin registro en el backend. */
export async function apiMaterialCampanaMeta(cambio: CambioDeCampana): Promise<EscrituraDeCampana | null> {
  const res = await apiFetch(`${BASE}/meta`, json("PUT", cuerpoSinVacios(cambio)));
  if (await rutaAusente(res)) return null;
  return normalizarEscrituraDeCampana(await handle<unknown>(res));
}

/** Marca o reabre una sección como cerrada; devuelve las secciones cerradas que quedaron, o `null` sin la ruta. */
export async function apiMaterialCampanaSeccionCerrada(entrada: { id: string; seccion: string; cerrada: boolean }): Promise<string[] | null> {
  const res = await apiFetch(`${BASE}/secciones-cerradas`, json("PUT", entrada));
  if (await rutaAusente(res)) return null;
  const crudo = await handle<unknown>(res);
  return seccionesCerradasDe(esRegistro(crudo) ? crudo.secciones_cerradas : undefined);
}

/** Avisos de las escrituras del registro; nunca repiten el valor escrito. */
const AVISO_DEL_REGISTRO: Readonly<Record<string, string>> = {
  E_COLLECTION_CAMPAIGN_NOT_FOUND: "Esa campaña ya no existe en el proyecto. Se volvió a leer la lista.",
  E_COLLECTION_CAMPAIGN_TIPO: "Ese tipo de campaña no existe.",
  E_COLLECTION_CAMPAIGN_TIPO_NO_DISPONIBLE: "Ese tipo de campaña todavía no se puede crear en este proyecto.",
  E_COLLECTION_CAMPAIGN_AULAS_UNICA: "El proyecto ya tiene su campaña de aulas: ábrela desde la lista.",
  E_COLLECTION_CAMPAIGN_TERRITORIAL_UNICA: "El proyecto ya tiene su campaña territorial: ábrela desde la lista.",
  E_COLLECTION_CAMPAIGN_TELEFONICA_UNICA: "El proyecto ya tiene su campaña telefónica: ábrela desde la lista.",
  E_COLLECTION_CAMPAIGN_TERRITORIAL_SIN_ENVIO: "Esa fase no tiene una muestra enviada: envíala desde Hojas de ruta.",
  E_COLLECTION_CAMPAIGN_STALE: "Otro cambio se guardó antes. Se volvió a leer la lista de campañas.",
  E_COLLECTION_STATE_STALE: "Otro cambio del módulo se guardó antes. Se volvió a leer la lista de campañas.",
  E_COLLECTION_CAMPAIGN_INVALID: "Ese cambio no aplica a este tipo de campaña.",
  E_COLLECTION_MAIL_CAMPAIGN_NAME: "El nombre o el actor tienen forma de dirección de correo: escribe un rótulo que no la tenga.",
};

export function avisoDelRegistro(causa: unknown, porDefecto: string): string {
  if (causa instanceof ApiError && AVISO_DEL_REGISTRO[causa.code]) return AVISO_DEL_REGISTRO[causa.code];
  return causa instanceof Error && causa.message ? causa.message : porDefecto;
}

/** Rechazos tras los que la lista local ya no es la del servidor. */
export function hayQueReleerElRegistro(causa: unknown): boolean {
  return causa instanceof ApiError
    && ["E_COLLECTION_CAMPAIGN_STALE", "E_COLLECTION_STATE_STALE", "E_COLLECTION_CAMPAIGN_NOT_FOUND"].includes(causa.code);
}
