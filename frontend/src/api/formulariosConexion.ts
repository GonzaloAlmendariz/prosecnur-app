// formulariosConexion.ts — uso del formulario (encuesta o control), campos que exige un formulario de control,
// su proyecto en Kobo y los formularios de control que Material de campo asigna a sus campañas.
//
// Decisión de Gonzalo (9 dic 2026): el uso se declara en el formulario; Material de campo y Monitoreo lo heredan.
// Backend: xlsform_control_contrato.R, xlsform_kobo_vinculo.R, collection_formularios_control.R.
//
// No se reexporta desde el barrel `client.ts`.

import { apiFetch, handle, headers } from "./core";

export type UsoDeFormulario = "encuesta" | "control" | "registro";

export type EstadoDeCampo = "ok" | "falta" | "tipo";

/** Un campo del contrato de control, con lo que se encontró en el formulario. */
export type CampoDeControl = {
  nombre: string;
  rotulo: string;
  /** Para qué lo usa Monitoreo. */
  para: string;
  tipos: string[];
  estado: EstadoDeCampo;
  /** Nombre de la pregunta que lo cubre, si la hay. */
  encontrado: string | null;
  tipo: string | null;
};

export type RevisionDeControl = {
  familia: string;
  titulo: string;
  descripcion: string;
  cumple: boolean;
  obligatorios: CampoDeControl[];
  opcionales: CampoDeControl[];
  faltan: string[];
};

export type VinculoKobo = {
  base_url: string;
  asset_uid: string;
  url: string;
  nombre: string;
  publicado_en: string;
  vinculado_en: string;
  origen: "publicado" | "vinculado" | string;
};

export type CampanaDeMaterial = { id: string; tipo: string; nombre: string };

export type ConexionDeFormulario = {
  form_id: string;
  nombre: string;
  uso: UsoDeFormulario;
  familia: string;
  control: RevisionDeControl;
  /** Campos que exige el uso declarado (control o registro); `null` en una encuesta. */
  contrato_uso: RevisionDeControl | null;
  kobo: VinculoKobo | null;
  campanas: CampanaDeMaterial[];
};

/** Un formulario del estudio visto desde Monitoreo: sin workbook. */
export type FormularioDelEstudio = {
  id: string;
  nombre: string;
  uso: UsoDeFormulario;
  kobo: VinculoKobo | null;
  /** Su proyecto de Kobo ya es una fuente de Monitoreo. */
  conectado: boolean;
  /** `null` cuando es una encuesta. */
  cumple_control: boolean | null;
  faltan: string[];
  n_preguntas: number;
  campanas: CampanaDeMaterial[];
};

type Registro = Record<string, unknown>;

function registro(value: unknown): Registro {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Registro) : {};
}

function texto(value: unknown): string {
  if (Array.isArray(value)) return texto(value[0]);
  return typeof value === "string" ? value : value == null ? "" : String(value);
}

function lista(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  // jsonlite serializa una lista nombrada vacía como {}.
  return [];
}

function textos(value: unknown): string[] {
  // Un vector de largo 1 llega de jsonlite como escalar (auto_unbox): "select_one" y no ["select_one"].
  if (typeof value === "string") return value ? [value] : [];
  return lista(value).map(texto).filter(Boolean);
}

export function normalizarUso(value: unknown): UsoDeFormulario {
  const uso = texto(value);
  return uso === "control" || uso === "registro" ? uso : "encuesta";
}

export function normalizarVinculoKobo(value: unknown): VinculoKobo | null {
  const r = registro(value);
  const uid = texto(r.asset_uid);
  if (!uid) return null;
  return {
    base_url: texto(r.base_url),
    asset_uid: uid,
    url: texto(r.url),
    nombre: texto(r.nombre),
    publicado_en: texto(r.publicado_en),
    vinculado_en: texto(r.vinculado_en),
    origen: texto(r.origen) || "vinculado",
  };
}

function normalizarCampo(value: unknown): CampoDeControl {
  const r = registro(value);
  const estado = texto(r.estado);
  return {
    nombre: texto(r.nombre),
    rotulo: texto(r.rotulo),
    para: texto(r.para),
    tipos: textos(r.tipos),
    estado: estado === "ok" || estado === "tipo" ? estado : "falta",
    encontrado: texto(r.encontrado) || null,
    tipo: texto(r.tipo) || null,
  };
}

export function normalizarRevisionDeControl(value: unknown): RevisionDeControl {
  const r = registro(value);
  return {
    familia: texto(r.familia),
    titulo: texto(r.titulo),
    descripcion: texto(r.descripcion),
    cumple: r.cumple === true || (Array.isArray(r.cumple) && r.cumple[0] === true),
    obligatorios: lista(r.obligatorios).map(normalizarCampo),
    opcionales: lista(r.opcionales).map(normalizarCampo),
    faltan: textos(r.faltan),
  };
}

function normalizarCampana(value: unknown): CampanaDeMaterial {
  const r = registro(value);
  return { id: texto(r.id), tipo: texto(r.tipo), nombre: texto(r.nombre) || texto(r.id) };
}

export function normalizarConexion(value: unknown): ConexionDeFormulario {
  const r = registro(value);
  return {
    form_id: texto(r.form_id),
    nombre: texto(r.nombre),
    uso: normalizarUso(r.uso),
    familia: texto(r.familia),
    control: normalizarRevisionDeControl(r.control),
    contrato_uso: r.contrato_uso && typeof r.contrato_uso === "object" && !Array.isArray(r.contrato_uso) ? normalizarRevisionDeControl(r.contrato_uso) : null,
    kobo: normalizarVinculoKobo(r.kobo),
    campanas: lista(r.campanas).map(normalizarCampana),
  };
}

export function normalizarFormularioDelEstudio(value: unknown): FormularioDelEstudio | null {
  const r = registro(value);
  const id = texto(r.id);
  if (!id) return null;
  const cumple = Array.isArray(r.cumple_control) ? r.cumple_control[0] : r.cumple_control;
  return {
    id,
    nombre: texto(r.nombre) || "Formulario",
    uso: normalizarUso(r.uso),
    kobo: normalizarVinculoKobo(r.kobo),
    conectado: r.conectado === true || (Array.isArray(r.conectado) && r.conectado[0] === true),
    cumple_control: typeof cumple === "boolean" ? cumple : null,
    faltan: textos(r.faltan),
    n_preguntas: Number(texto(r.n_preguntas)) || 0,
    campanas: lista(r.campanas).map(normalizarCampana),
  };
}

const ruta = (formId: string) => `/api/xlsform-editor/forms/${encodeURIComponent(formId)}`;

function postJson(body: unknown): RequestInit {
  return { method: "POST", headers: headers({ "Content-Type": "application/json" }), body: JSON.stringify(body) };
}

export async function apiConexionDeFormulario(formId: string): Promise<ConexionDeFormulario> {
  return normalizarConexion(await handle<unknown>(await apiFetch(`${ruta(formId)}/conexion`, { method: "GET", headers: headers() })));
}

export async function apiDeclararUso(formId: string, uso: UsoDeFormulario): Promise<ConexionDeFormulario> {
  return normalizarConexion(await handle<unknown>(await apiFetch(`${ruta(formId)}/uso`, postJson({ uso }))));
}

export async function apiPublicarEnKobo(formId: string, opciones: { connection_profile_id?: string } = {}): Promise<{ kobo: VinculoKobo | null; reemplazado: boolean }> {
  const r = registro(await handle<unknown>(await apiFetch(`${ruta(formId)}/kobo/publicar`, postJson(opciones))));
  return { kobo: normalizarVinculoKobo(r.kobo), reemplazado: r.reemplazado === true || (Array.isArray(r.reemplazado) && r.reemplazado[0] === true) };
}

/** Un cambio que alcanza a respuestas ya recogidas en Kobo (api/R/xlsform_kobo_comparar.R). */
export type CambioEnKobo = {
  clase: "codigo_pregunta" | "pregunta_quitada" | "tipo_pregunta" | "entra_repeticion" | "sale_repeticion" | "codigo_opcion" | "opcion_quitada" | "texto_opcion";
  /** Texto de la pregunta o de la opción. */
  texto: string;
  /** Texto que la opción tiene en Kobo, cuando cambió. */
  antes: string;
  de: string;
  a: string;
  nombre: string;
  lista: string;
  preguntas: string[];
  corregible: boolean;
};

export type ComparacionConKobo =
  | { legible: false; motivo: string; descarga: string }
  | {
    legible: true;
    nombre: string;
    /** null si Kobo no informa cuántas respuestas tiene. */
    respuestas: number | null;
    /** Fecha en que el proyecto se editó en Kobo después de publicarlo desde la app. */
    editado_en: string;
    afecta: CambioEnKobo[];
    nuevas: { preguntas: number; opciones: number; textos: number; reglas: number };
    n_kobo: number;
    n_comunes: number;
  };

const CLASES_DE_CAMBIO: ReadonlySet<string> = new Set<CambioEnKobo["clase"]>([
  "codigo_pregunta", "pregunta_quitada", "tipo_pregunta", "entra_repeticion", "sale_repeticion", "codigo_opcion", "opcion_quitada", "texto_opcion",
]);

const verdadero = (value: unknown) => value === true || (Array.isArray(value) && value[0] === true);
const entero = (value: unknown) => Number(texto(value)) || 0;

export function normalizarComparacion(value: unknown): ComparacionConKobo {
  const r = registro(value);
  if (!verdadero(r.legible)) return { legible: false, motivo: texto(r.motivo), descarga: texto(r.descarga) };
  const nuevas = registro(r.nuevas);
  const respuestas = texto(r.respuestas);
  return {
    legible: true,
    nombre: texto(r.nombre),
    respuestas: respuestas === "" ? null : Number(respuestas),
    editado_en: texto(r.editado_en),
    afecta: lista(r.afecta).map(registro).filter((c) => CLASES_DE_CAMBIO.has(texto(c.clase))).map((c) => ({
      clase: texto(c.clase) as CambioEnKobo["clase"],
      texto: texto(c.texto),
      antes: texto(c.antes),
      de: texto(c.de),
      a: texto(c.a),
      nombre: texto(c.nombre),
      lista: texto(c.lista),
      preguntas: textos(c.preguntas),
      corregible: verdadero(c.corregible),
    })),
    nuevas: { preguntas: entero(nuevas.preguntas), opciones: entero(nuevas.opciones), textos: entero(nuevas.textos), reglas: entero(nuevas.reglas) },
    n_kobo: entero(r.n_kobo),
    n_comunes: entero(r.n_comunes),
  };
}

/** Lo que cambiaría en Kobo al publicar. Solo lee. */
export async function apiCompararConKobo(formId: string): Promise<ComparacionConKobo> {
  return normalizarComparacion(await handle<unknown>(await apiFetch(`${ruta(formId)}/kobo/comparar`, { method: "GET", headers: headers() })));
}

export async function apiVincularKobo(formId: string, url: string): Promise<{ kobo: VinculoKobo | null; nombre_leido: boolean }> {
  const r = registro(await handle<unknown>(await apiFetch(`${ruta(formId)}/kobo/vincular`, postJson({ url }))));
  return { kobo: normalizarVinculoKobo(r.kobo), nombre_leido: r.nombre_leido === true || (Array.isArray(r.nombre_leido) && r.nombre_leido[0] === true) };
}

export async function apiDesvincularKobo(formId: string): Promise<void> {
  await handle<unknown>(await apiFetch(`${ruta(formId)}/kobo`, { method: "DELETE", headers: headers() }));
}

export async function apiFormulariosDelEstudio(): Promise<{ familia: string; formularios: FormularioDelEstudio[]; contrato: { titulo: string } }> {
  const r = registro(await handle<unknown>(await apiFetch("/api/monitoreo/fuentes/formularios", { method: "GET", headers: headers() })));
  return {
    familia: texto(r.familia),
    formularios: lista(r.formularios).map(normalizarFormularioDelEstudio).filter((f): f is FormularioDelEstudio => f != null),
    contrato: { titulo: texto(registro(r.contrato).titulo) },
  };
}

export type FormulariosDeControlDeMaterial = {
  campanas: Array<CampanaDeMaterial & { formularios: string[] }>;
  formularios: FormularioDelEstudio[];
  contrato: { titulo: string; descripcion: string };
};

function normalizarControlDeMaterial(value: unknown): FormulariosDeControlDeMaterial {
  const r = registro(value);
  return {
    campanas: lista(r.campanas).map((c) => ({ ...normalizarCampana(c), formularios: textos(registro(c).formularios) })),
    formularios: lista(r.formularios).map(normalizarFormularioDelEstudio).filter((f): f is FormularioDelEstudio => f != null),
    contrato: { titulo: texto(registro(r.contrato).titulo), descripcion: texto(registro(r.contrato).descripcion) },
  };
}

export async function apiFormulariosDeControlDeMaterial(): Promise<FormulariosDeControlDeMaterial> {
  return normalizarControlDeMaterial(await handle<unknown>(await apiFetch("/api/recopiladores/formularios-control", { method: "GET", headers: headers() })));
}

export async function apiAsignarFormularioDeControl(campaignId: string, formId: string, asignado: boolean): Promise<FormulariosDeControlDeMaterial> {
  return normalizarControlDeMaterial(await handle<unknown>(await apiFetch(
    "/api/recopiladores/formularios-control",
    postJson({ campaign_id: campaignId, form_id: formId, asignado }),
  )));
}
