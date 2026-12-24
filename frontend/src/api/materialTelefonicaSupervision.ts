// materialTelefonicaSupervision.ts: la supervisión de la campaña telefónica (ADR 0155 §2, etapa 6).
//
// Bajo /api/recopiladores/campaigns/telefonica/supervision:
//   GET  ?id=                    los cortes fechados, dónde va la base y los dos enlaces
//   PUT  {id, expected_revision, cortes?: [{desde, hasta}], libro?, formulario?, encuesta?}
//                                422 E_COLLECTION_TELEFONICA_SUPERVISION_INVALIDA si un corte está al revés o se
//                                cruza; 409 _STALE con revisión vieja y _CORTE_EN_USO si cambia uno con selección
//   GET  casos?id=&corte=        los casos que Monitoreo eligió para el corte, con su motivo
//   POST seleccion {id, corte, llaves, supervisar}  qué sospechosos entran en la base; devuelve los casos
//   POST excel {id, corte}       la base del supervisor del corte en Excel
//   POST sheets {id, corte, enlace?}  la pestaña del corte en el Sheets de supervisión
//   POST sheets/drive {id, corte}     la misma base, creada en la carpeta del estudio en Drive (etapa 7)
//
// Normalización defensiva: R manda un vector de uno como escalar, NA como null y una lista vacía
// como `{}`. Un backend que todavía no tiene estas rutas (404 de plumber) o que no responde no
// rompe la vista: la lectura vuelve vacía y dice por qué (`causa`).

import { ApiError, apiFetch, handle, headers } from "./core";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";
import { normalizarSupervisionEnSheets, type SupervisionEnSheets } from "./materialSupervision";
import { enlaceSeguro, normalizarEnDrive, type EnDrive } from "./materialTelefonica";
import { enteroONulo, lista, registro, texto } from "./normalizarR";

const RUTA = "/api/recopiladores/campaigns/telefonica/supervision";

/** Dónde va la base del supervisor: en el libro de la ronda o en un libro aparte (defecto). */
export type DondeVaLaBase = "dentro" | "aparte";

/** Por qué entra un caso a la supervisión. */
export type MotivoDeSupervision = "sorteo" | "sospecha" | "marcado";

/**
 * El estado de un corte. `subida` es de la etapa 7 (base subida a Drive); en esta etapa la base
 * construida (Excel o Sheets) se lee como `generada`.
 */
export type EstadoDeCorte = "proximo" | "en_curso" | "esperando" | "lista" | "generada" | "subida";

export type PorMotivo = Record<MotivoDeSupervision, number>;

export type CorteDeSupervision = {
  /** Estable: `corte-<desde>`. */
  id: string;
  /** Fechas ISO `AAAA-MM-DD`, inclusivas. */
  desde: string;
  hasta: string;
  /** El nombre que manda el backend ("Corte II"); la vista lo deriva del orden si falta. */
  nombre: string;
  /** El estado que calculó el backend; `null` si no llegó o no se reconoce. */
  estado: EstadoDeCorte | null;
  /** El rótulo del estado que manda el backend (`estado_texto` o el mapa `estados`); "" si no llegó. */
  estado_texto: string;
  /** Casos que Monitoreo eligió; `null` mientras no hay selección. */
  casos: number | null;
  por_motivo: PorMotivo | null;
  /** La base construida: el archivo o el Sheets y cuándo. */
  generada: BaseGenerada | null;
  /**
   * "monitoreo": un corte que Monitoreo mandó por su cuenta (id `lote-<lote_id>`); no se edita ni viaja en el PUT de
   * los cortes de Material. "material": los que se planean aquí.
   */
  origen?: "material" | "monitoreo";
  /** El lote de Monitoreo del corte (`ronda-2`), o "" mientras no hay selección. */
  lote_id?: string;
};

/**
 * La base construida de un corte. `tipo` "sheets" con `url` es la que Monitoreo lee (en el Drive del estudio, creada
 * desde aquí o en un Sheets pegado); "excel" es la descarga. `tipo` vacío si el backend no lo mandó.
 */
export type BaseGenerada = { archivo: string; en: string; tipo: "excel" | "sheets" | ""; url: string };

export type SupervisionTelefonica = {
  cortes: CorteDeSupervision[];
  libro: DondeVaLaBase;
  formulario: string;
  encuesta: string;
  revision: number;
  /** La fecha de hoy con que el backend calculó los estados (ISO); "" si no llegó. */
  hoy: string;
  /** Avisos del backend sobre los cortes. */
  avisos: string[];
  /** Por qué la lectura vino vacía sin ser un error de la campaña (ruta ausente, backend sin respuesta). */
  causa: string | null;
};

export type CasoDeSupervision = {
  llave: string;
  responsable: string;
  fecha: string;
  motivo: MotivoDeSupervision | null;
  detalle: string;
  /** `false`: un sospechoso que se dejó fuera de la base del supervisor. */
  supervisar: boolean;
};

export type CasosDelCorte = { casos: CasoDeSupervision[]; causa: string | null };

export const SIN_RUTA_DE_SUPERVISION = "Esta versión del backend todavía no guarda los cortes de supervisión.";
export const SIN_RESPUESTA_DEL_BACKEND = "El backend no respondió; los cortes se leen al volver a conectarse.";
export const SIN_RUTA_DE_CASOS = "Esta versión del backend todavía no publica los casos elegidos por corte.";

const ISO = /^\d{4}-\d{2}-\d{2}$/;

function fechaIso(valor: unknown): string {
  const t = texto(valor).slice(0, 10);
  return ISO.test(t) ? t : "";
}

function sinTildes(valor: string): string {
  return valor.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[\s-]+/g, "_");
}

/** El estado del backend, sea un código (`en_curso`) o el rótulo ("Encuestas en curso"). */
export function estadoDeCorteDesde(valor: unknown): EstadoDeCorte | null {
  const t = sinTildes(texto(valor));
  if (!t) return null;
  if (t.startsWith("proxim")) return "proximo";
  if (t.includes("curso")) return "en_curso";
  if (t.includes("esperando")) return "esperando";
  if (t.includes("subida") || t.includes("drive")) return "subida";
  if (t.includes("generad")) return "generada";
  if (t.includes("lista")) return "lista";
  return null;
}

export function motivoDesde(valor: unknown): MotivoDeSupervision | null {
  const t = sinTildes(texto(valor));
  if (t === "sorteo" || t.includes("aleatori") || t.includes("azar")) return "sorteo";
  if (t.startsWith("sospech")) return "sospecha";
  if (t.startsWith("marcad")) return "marcado";
  return null;
}

function porMotivo(valor: unknown): PorMotivo | null {
  const o = registro(valor);
  if (!Object.keys(o).length) return null;
  return { sorteo: enteroONulo(o.sorteo) ?? 0, sospecha: enteroONulo(o.sospecha) ?? 0, marcado: enteroONulo(o.marcado) ?? 0 };
}

function generada(valor: unknown): CorteDeSupervision["generada"] {
  const o = registro(valor);
  if (!Object.keys(o).length) return null;
  const archivo = texto(o.file_id) || texto(o.spreadsheet_id) || texto(o.url) || texto(o.filename);
  const t = texto(o.tipo);
  const tipo = t === "excel" || t === "sheets" ? t : "";
  const id = texto(o.spreadsheet_id);
  const url = tipo === "sheets" ? enlaceSeguro(o.url) || (id ? `https://docs.google.com/spreadsheets/d/${encodeURIComponent(id)}/edit` : "") : "";
  return { archivo, en: texto(o.en), tipo, url };
}

/** Los avisos llegan como texto o como objeto con `message`/`mensaje`. */
function avisos(valor: unknown): string[] {
  const crudos = Array.isArray(valor) ? valor : valor == null ? [] : [valor];
  return crudos.map((a) => {
    const o = registro(a);
    return Object.keys(o).length ? texto(o.message) || texto(o.mensaje) || texto(o.texto) : texto(a);
  }).filter(Boolean);
}

export function normalizarCorte(valor: unknown, estados: Record<string, unknown> = {}): CorteDeSupervision | null {
  const o = registro(valor);
  const desde = fechaIso(o.desde);
  const hasta = fechaIso(o.hasta);
  if (!desde || !hasta) return null;
  return {
    id: texto(o.id) || `corte-${desde}`,
    desde,
    hasta,
    nombre: texto(o.nombre),
    estado: estadoDeCorteDesde(o.estado),
    estado_texto: texto(o.estado_texto) || texto(estados[texto(o.estado)]),
    casos: enteroONulo(o.casos),
    por_motivo: porMotivo(o.por_motivo),
    generada: generada(o.generada),
    origen: texto(o.origen) === "monitoreo" ? "monitoreo" : "material",
    lote_id: texto(o.lote_id),
  };
}

export function normalizarSupervisionTelefonica(r: unknown): SupervisionTelefonica {
  const o = registro(r);
  const estados = registro(o.estados);
  const cortes = lista(o.cortes).map((c) => normalizarCorte(c, estados)).filter((c): c is CorteDeSupervision => c !== null);
  return {
    cortes,
    libro: texto(o.libro) === "dentro" ? "dentro" : "aparte",
    formulario: texto(o.formulario),
    encuesta: texto(o.encuesta),
    revision: enteroONulo(o.revision) ?? 0,
    hoy: ISO.test(texto(o.hoy).slice(0, 10)) ? texto(o.hoy).slice(0, 10) : "",
    avisos: avisos(o.avisos),
    causa: null,
  };
}

export function normalizarCasosDelCorte(r: unknown): CasosDelCorte {
  const o = registro(r);
  return {
    casos: lista(o.casos).map((c) => ({
      llave: texto(c.llave),
      responsable: texto(c.responsable),
      fecha: texto(c.fecha),
      motivo: motivoDesde(c.motivo),
      detalle: texto(c.detalle),
      supervisar: c.supervisar !== false,
    })).filter((c) => c.llave),
    causa: null,
  };
}

/** Una ruta que este backend aún no tiene (404 de plumber, sin código de dominio). */
function rutaAusente(e: unknown): boolean {
  return e instanceof ApiError && e.code === "HTTP_404";
}

/**
 * Lee una ruta GET. `null` si `fetch` se rechazó (el backend no respondió); solo ese paso se trata como sin
 * respuesta, para que un error del propio cliente no se disfrace de backend caído.
 */
async function leer(url: string): Promise<Response | null> {
  const init = { headers: headers() };
  try {
    return await apiFetch(url, init);
  } catch (e: unknown) {
    if (e instanceof TypeError) return null;
    throw e;
  }
}

const VACIA: Omit<SupervisionTelefonica, "causa"> = { cortes: [], libro: "aparte", formulario: "", encuesta: "", revision: 0, hoy: "", avisos: [] };

export async function apiTelefonicaSupervision(campaignId: string): Promise<SupervisionTelefonica> {
  const qs = new URLSearchParams({ id: campaignId });
  const res = await leer(`${RUTA}?${qs.toString()}`);
  if (!res) return { ...VACIA, causa: SIN_RESPUESTA_DEL_BACKEND };
  let crudo: unknown;
  try {
    crudo = await handle<unknown>(res);
  } catch (e: unknown) {
    if (rutaAusente(e)) return { ...VACIA, causa: SIN_RUTA_DE_SUPERVISION };
    throw e;
  }
  return normalizarSupervisionTelefonica(crudo);
}

export type CambioDeSupervision = {
  /** Reemplaza la lista entera; el backend deriva el id (`corte-<desde>`) y el nombre. */
  cortes?: readonly Pick<CorteDeSupervision, "desde" | "hasta">[];
  libro?: DondeVaLaBase;
  formulario?: string;
  encuesta?: string;
};

export async function apiTelefonicaSupervisionGuardar(
  campaignId: string,
  cambio: CambioDeSupervision,
  expectedRevision: number,
): Promise<SupervisionTelefonica> {
  const cuerpo: Record<string, unknown> = { id: campaignId, expected_revision: expectedRevision };
  if (cambio.cortes) cuerpo.cortes = cambio.cortes.map(({ desde, hasta }) => ({ desde, hasta }));
  if (cambio.libro) cuerpo.libro = cambio.libro;
  if (cambio.formulario !== undefined) cuerpo.formulario = cambio.formulario;
  if (cambio.encuesta !== undefined) cuerpo.encuesta = cambio.encuesta;
  return normalizarSupervisionTelefonica(await handle<unknown>(await apiFetch(RUTA, {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpo),
  })));
}

export async function apiTelefonicaSupervisionCasos(campaignId: string, corteId: string): Promise<CasosDelCorte> {
  const qs = new URLSearchParams({ id: campaignId, corte: corteId });
  const res = await leer(`${RUTA}/casos?${qs.toString()}`);
  if (!res) return { casos: [], causa: SIN_RESPUESTA_DEL_BACKEND };
  let crudo: unknown;
  try {
    crudo = await handle<unknown>(res);
  } catch (e: unknown) {
    if (rutaAusente(e)) return { casos: [], causa: SIN_RUTA_DE_CASOS };
    throw e;
  }
  return normalizarCasosDelCorte(crudo);
}

/** Deja dentro o fuera de la base a los sospechosos pedidos; el resto de la selección no se toca. */
export async function apiTelefonicaSupervisionElegir(campaignId: string, corteId: string, llaves: readonly string[], supervisar: boolean): Promise<CasosDelCorte> {
  return normalizarCasosDelCorte(await handle<unknown>(await apiFetch(`${RUTA}/seleccion`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ id: campaignId, corte: corteId, llaves, supervisar }),
  })));
}

/** La base del supervisor de un corte, con su nombre y el meta del entregable (ADR 0133). */
export type BaseDelCorte = { file_id: string; filename: string; casos: number } & CamposDeEntregable;

export async function apiTelefonicaSupervisionExcel(campaignId: string, corteId: string): Promise<BaseDelCorte> {
  const r = await handle<unknown>(await apiFetch(`${RUTA}/excel`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ id: campaignId, corte: corteId }),
  }));
  const o = registro(r);
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió la base del supervisor.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename), casos: enteroONulo(o.casos) ?? 0 };
}

/** Arma la pestaña del corte en el Sheets de supervisión; sin enlace usa el ya recordado. */
export async function apiTelefonicaSupervisionSheets(campaignId: string, corteId: string, enlace = ""): Promise<SupervisionEnSheets> {
  const cuerpo: Record<string, unknown> = { id: campaignId, corte: corteId };
  if (enlace.trim()) cuerpo.enlace = enlace.trim();
  return normalizarSupervisionEnSheets(await handle<unknown>(await apiFetch(`${RUTA}/sheets`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpo),
  })));
}

/** La base del corte subida a Drive: la siembra de siempre más lo que agrega Drive. */
export type SupervisionEnDrive = SupervisionEnSheets & EnDrive;

export function normalizarSupervisionEnDrive(r: unknown): SupervisionEnDrive {
  return { ...normalizarSupervisionEnSheets(r), ...normalizarEnDrive(r) };
}

/**
 * "Generar y subir a Drive" de la base de un corte (etapa 7): con el libro aparte y sin documento de supervisión, lo
 * crea en la carpeta del estudio; con documento o con el libro dentro, siembra lo que falte. Mismos errores que el
 * libro de barrido.
 */
export async function apiTelefonicaSupervisionSheetsDrive(campaignId: string, corteId: string): Promise<SupervisionEnDrive> {
  return normalizarSupervisionEnDrive(await handle<unknown>(await apiFetch(`${RUTA}/sheets/drive`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ id: campaignId, corte: corteId }),
  })));
}
