// materialTelefonica.ts — la campaña telefónica de Material (P10, etapa 4).
//
//   GET/PUT /api/recopiladores/campaigns/telefonica/config   la configuración (sin datos
//       personales: el listado vive en el archivo del operativo).
//   POST    /api/recopiladores/campaigns/telefonica/plantilla  el libro del barrido.
//       La config lleva también la forma del libro (etapa 4): textos de la hoja Información,
//       columnas de la hoja Barrido en su orden y sus opciones; sin ellas, sus defectos.
//   GET/POST /api/recopiladores/campaigns/telefonica/base-barrido  cuántos casos saldrían de la
//       selección de Cálculo de muestra y el libro lleno con ellos.
//   GET/POST/DELETE /api/recopiladores/campaigns/telefonica/base-cliente  la base del cliente de una
//       ronda (ADR 0156): se sube por /api/files/upload (kind `telefonica_base_cliente`) y viaja en el
//       .pulso. POST .../base-cliente/formato da el Excel vacío; POST .../rondas abre la ronda siguiente.
//
// Normalización defensiva: R serializa un vector de largo uno como escalar, un NA como
// `null` y una lista vacía como `{}`.

import { ApiError, apiFetch, handle, headers } from "./core";
import { lecturaCompartida } from "./lecturaCompartida";
import { apiUpload } from "./estudio";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";

export type ClaseDeStatus = "efectiva" | "pendiente" | "no_contacto" | "rechazo" | "invalido";

/** `definicion` es opcional en el catálogo ("" si falta) y va a la hoja Información del libro. */
export type StatusDelBarrido = { codigo: string; status: string; clase: ClaseDeStatus; definicion: string };

/** La definición estándar de un status; se empareja por `codigo`, nunca por la etiqueta. */
export type DefinicionEstandar = { codigo: string; status: string; definicion: string };

/** Hasta cuántos caracteres admite R la definición de un status (`.MBP_DEFINICION_MAX`). */
export const DEFINICION_DE_STATUS_MAX = 300;

export type ConfigTelefonica = {
  campaign_id: string;
  llave: string;
  estratos: string[];
  telefonos: TelefonosPorCaso;
  reemplazo: boolean;
  muestra: number;
  backup: number;
  responsables: string[];
  /** Los responsables vienen del padrón del equipo de Monitoreo, no tecleados (se siembran, no se guardan). */
  responsables_del_padron: boolean;
  /** Rótulo de la última columna de la cola: "Observación" u "Observaciones" según el estudio (T13). */
  observacion: string;
  /** Estratos marcados sensibles (p. ej. "Estatus Legal"): no salen al Sheets ni a ningún artefacto (T14). */
  sensibles: string[];
  status: StatusDelBarrido[];
  /** El estudio mandó su propio catálogo (si no, es el del RMS). */
  status_propio: boolean;
  definiciones_estandar: DefinicionEstandar[];
  revision: number;
  /** Columnas que Monitoreo telefónico lee del Sheets: no se renombran. */
  lee_monitoreo: string[];
  /** El documento del barrido de esta campaña y si Monitoreo ya lo conectó como fuente (revamp v5). */
  barrido: EstadoDelBarrido;
  // ---- El libro de barrido (ADR 0155 §4, etapa 4): hoja Información y forma de la hoja Barrido ----
  fecha_campo: string;
  enlace_encuesta: string;
  mas_informacion: string;
  speech_whatsapp: string;
  /** "Teléfono de la encuesta" es opcional: apagada, la columna no existe (ni su lista ni su validación). */
  telefono_encuesta: boolean;
  /** Las columnas de la hoja Barrido de izquierda a derecha; "Cod pulso" va siempre primero. */
  columnas: ColumnaDelBarrido[];
  opciones: OpcionesDelLibro;
  // ---- Rondas (ADR 0155 §4, ADR 0156): sin rondas declaradas, la campaña tiene la ronda 1 implícita ----
  rondas: RondaTelefonica[];
  ronda_actual: number;
};

export type EstadoDeRonda = "en_curso" | "cerrada";
export type RondaTelefonica = { numero: number; estado: EstadoDeRonda; creada: string; /** Si la ronda ya tiene su base del cliente. */ con_base?: boolean };

/** Las rondas en orden; sin ninguna, la 1 en curso. La ronda actual es una que existe (si no, la última). */
export function normalizarRondas(valor: unknown, actual: unknown): { rondas: RondaTelefonica[]; ronda_actual: number } {
  const vistas = new Set<number>();
  const rondas = lista(valor).flatMap((r): RondaTelefonica[] => {
    if (!esRegistro(r)) return [];
    const numero = entero(r.numero);
    if (numero < 1 || vistas.has(numero)) return [];
    vistas.add(numero);
    return [{ numero, estado: texto(r.estado) === "cerrada" ? "cerrada" : "en_curso", creada: texto(r.creada), ...(typeof escalar(r.con_base) === "boolean" ? { con_base: escalar(r.con_base) === true } : {}) }];
  }).sort((a, b) => a.numero - b.numero);
  if (!rondas.length) return { rondas: [{ numero: 1, estado: "en_curso", creada: "" }], ronda_actual: 1 };
  const pedida = entero(actual);
  return { rondas, ronda_actual: vistas.has(pedida) ? pedida : rondas[rondas.length - 1].numero };
}

/** De dónde sale una columna del libro: la base del cliente, la asignación, el operador o el reemplazo. */
export type GrupoDeColumna = "base" | "asignacion" | "operador" | "reemplazo";

export type ColumnaDelBarrido = {
  nombre: string;
  grupo: GrupoDeColumna;
  /** Protegida salvo las que llena el operador. */
  protegida: boolean;
  incluida: boolean;
  /** La leen Monitoreo o supervisión: no se excluye. */
  fija: boolean;
};

export type OpcionesDelLibro = {
  /** "codigo", "responsable" o el nombre de un estrato (luego por código). */
  ordenar_por: string;
  proteger: boolean;
  desplegable_status: boolean;
  desplegable_responsable: boolean;
  filtro: boolean;
};

/** Hasta cuántos caracteres admite R cada texto de la hoja Información. */
export const LIMITES_DEL_LIBRO = {
  fecha_campo: 60,
  enlace_encuesta: 500,
  mas_informacion: 300,
  speech_whatsapp: 1000,
} as const;

export type CampoDeTextoDelLibro = keyof typeof LIMITES_DEL_LIBRO;

export const COD_PULSO = "Cod pulso";
export const TELEFONO_DE_LA_ENCUESTA = "Teléfono de la encuesta";
const COLUMNAS_DE_REEMPLAZO = ["Reemplaza a", "Reemplazado por", "¿Se reemplaza con el respaldo?"];
const GRUPOS: readonly GrupoDeColumna[] = ["base", "asignacion", "operador", "reemplazo"];

export const OPCIONES_DEL_LIBRO_POR_DEFECTO: OpcionesDelLibro = {
  ordenar_por: "codigo",
  proteger: true,
  desplegable_status: true,
  desplegable_responsable: true,
  filtro: true,
};

type FormaDelLibro = Pick<ConfigTelefonica, "llave" | "reemplazo" | "telefonos" | "estratos" | "sensibles" | "observacion" | "telefono_encuesta">;

/**
 * Las columnas de la hoja Barrido como las arma R (collection_barrido_libro.R, `.mbl_columnas_defecto` y
 * `.mbl_columnas_efectivas`) cuando el backend no manda `columnas`: identidad, la cola del operador contigua
 * y el reemplazo al final. Solo un teléfono o un estrato se puede excluir; lo demás es fijo. Sin proteger va lo
 * que se llena en campo: la cola del operador y las tres del reemplazo; Origen y Tanda siguen protegidas.
 */
export function columnasPorDefecto(f: FormaDelLibro): ColumnaDelBarrido[] {
  const col = (nombre: string, grupo: GrupoDeColumna, excluible = false): ColumnaDelBarrido => ({
    nombre,
    grupo,
    protegida: !(grupo === "operador" || COLUMNAS_DE_REEMPLAZO.includes(nombre)),
    incluida: true,
    fija: !excluible,
  });
  return [
    col(COD_PULSO, "base"),
    col(f.llave, "base"),
    ...(f.reemplazo ? [col("Origen", "reemplazo"), col("Tanda", "reemplazo")] : []),
    col("Nombre", "base"),
    ...Array.from({ length: f.telefonos }, (_, i) => col(`Teléfono ${i + 1}`, "base", true)),
    ...f.estratos.map((e) => col(e, "base", true)),
    col("Responsable", "asignacion"),
    col("Status", "operador"),
    ...(f.telefono_encuesta ? [col(TELEFONO_DE_LA_ENCUESTA, "operador")] : []),
    col("Intentos", "operador"),
    col("Fecha", "operador"),
    col(f.observacion, "operador"),
    ...(f.reemplazo ? COLUMNAS_DE_REEMPLAZO.map((c) => col(c, "reemplazo")) : []),
  ];
}

function logico(valor: unknown, porDefecto: boolean): boolean {
  const v = escalar(valor);
  return typeof v === "boolean" ? v : porDefecto;
}

/** La lista efectiva que manda R; sin ella, la de `columnasPorDefecto`. "Cod pulso" queda primero y una fija, incluida. */
export function normalizarColumnasDelBarrido(valor: unknown, defecto: ColumnaDelBarrido[]): ColumnaDelBarrido[] {
  const conocida = new Map(defecto.map((c) => [c.nombre, c]));
  const vistas = new Set<string>();
  const leidas = lista(valor).flatMap((c): ColumnaDelBarrido[] => {
    if (!esRegistro(c)) return [];
    const nombre = texto(c.nombre);
    if (!nombre || vistas.has(nombre)) return [];
    vistas.add(nombre);
    const base = conocida.get(nombre);
    const g = texto(c.grupo) as GrupoDeColumna;
    const grupo = GRUPOS.includes(g) ? g : base?.grupo ?? "base";
    const fija = logico(c.fija, base?.fija ?? false);
    return [{ nombre, grupo, protegida: logico(c.protegida, base?.protegida ?? !(grupo === "operador" || COLUMNAS_DE_REEMPLAZO.includes(nombre))), incluida: fija || logico(c.incluida, true), fija }];
  });
  if (!leidas.length) return defecto;
  const cod = leidas.findIndex((c) => c.nombre === COD_PULSO);
  return cod > 0 ? [leidas[cod], ...leidas.filter((_, i) => i !== cod)] : leidas;
}

/** Un `ordenar_por` que no es código, responsable ni un estrato vigente vuelve a "codigo" (como en R). */
export function normalizarOpcionesDelLibro(valor: unknown, estratos: readonly string[]): OpcionesDelLibro {
  const o = esRegistro(valor) ? valor : {};
  const orden = texto(o.ordenar_por);
  const d = OPCIONES_DEL_LIBRO_POR_DEFECTO;
  return {
    ordenar_por: orden === "codigo" || orden === "responsable" || estratos.includes(orden) ? orden : d.ordenar_por,
    proteger: logico(o.proteger, d.proteger),
    desplegable_status: logico(o.desplegable_status, d.desplegable_status),
    desplegable_responsable: logico(o.desplegable_responsable, d.desplegable_responsable),
    filtro: logico(o.filtro, d.filtro),
  };
}

/**
 * Cómo lee Monitoreo el barrido de esta campaña (ADR 0155 §3, etapa 7): lo toma de Material ("material"), gana una
 * conexión manual a otro documento ("otro_documento") o la pestaña está conectada con otro papel ("otro_papel").
 * `null` sin barrido o con un backend anterior a la etapa 7.
 */
export type MonitoreoLoToma = "material" | "otro_documento" | "otro_papel";

export type EstadoDelBarrido = {
  construido: boolean;
  url: string | null;
  pestana: string | null;
  actualizado_en: string | null;
  conectado_en_monitoreo: boolean;
  monitoreo_lo_toma: MonitoreoLoToma | null;
  /** El Sheets que Monitoreo ya leía, tomado tal cual: la app solo lo lee y no siembra pestañas en él. */
  del_cliente: boolean;
  /** Sin barrido: el Sheets de barrido conectado en Monitoreo que la campaña puede tomar, o `null`. */
  de_monitoreo: { url: string; pestana: string } | null;
  /** En qué se quedó atrás el Sheets frente a la campaña de hoy: columnas que no tiene y casos que no caben. */
  diferencia: DiferenciaDelSheets | null;
};

export type DiferenciaDelSheets = {
  columnas: string[];
  filas: number;
  casos: number;
  /** Se creó con los casos escritos y esos casos son de un Excel anterior. */
  otra_base: boolean;
  /** La ronda para la que se creó, si ya no es la actual; 0 si es la misma. */
  ronda: number;
};

function diferenciaDelSheets(valor: unknown): DiferenciaDelSheets | null {
  if (!esRegistro(valor)) return null;
  const d = { columnas: textos(valor.columnas), filas: entero(valor.filas), casos: entero(valor.casos), otra_base: escalar(valor.otra_base) === true, ronda: entero(valor.ronda) };
  return d.columnas.length || d.casos > d.filas || d.otra_base || d.ronda ? d : null;
}

const LO_TOMA: readonly MonitoreoLoToma[] = ["material", "otro_documento", "otro_papel"];

export function normalizarEstadoDelBarrido(valor: unknown): EstadoDelBarrido {
  const o = esRegistro(valor) ? valor : {};
  const url = texto(o.url);
  const construido = escalar(o.construido) === true && Boolean(url);
  const toma = texto(o.monitoreo_lo_toma) as MonitoreoLoToma;
  return {
    construido,
    url: construido ? url : null,
    pestana: construido ? texto(o.pestana) || null : null,
    diferencia: construido ? diferenciaDelSheets(o.diferencia) : null,
    actualizado_en: construido ? texto(o.actualizado_en) || null : null,
    conectado_en_monitoreo: construido && escalar(o.conectado_en_monitoreo) === true,
    monitoreo_lo_toma: construido && LO_TOMA.includes(toma) ? toma : null,
    del_cliente: construido && escalar(o.del_cliente) === true,
    de_monitoreo: construido ? null : normalizarDeMonitoreo(o.de_monitoreo),
  };
}

function normalizarDeMonitoreo(valor: unknown): EstadoDelBarrido["de_monitoreo"] {
  const o = esRegistro(valor) ? valor : {};
  const url = texto(o.url);
  const pestana = texto(o.pestana);
  return url && pestana ? { url, pestana } : null;
}

export type TelefonosPorCaso = 1 | 2 | 3 | 4;

export type CambioTelefonico = Partial<{
  llave: string;
  estratos: string[];
  telefonos: TelefonosPorCaso;
  observacion: string;
  sensibles: string[];
  reemplazo: boolean;
  muestra: number;
  backup: number;
  responsables: string[];
  /** El catálogo completo, en su orden y con la definición de cada status; R lo valida con las reglas de la plantilla. */
  status: StatusDelBarrido[];
  fecha_campo: string;
  enlace_encuesta: string;
  mas_informacion: string;
  speech_whatsapp: string;
  telefono_encuesta: boolean;
  /** Todas las columnas de la lista efectiva, en el orden nuevo; R rechaza más, menos o una fija excluida. */
  columnas: Array<{ nombre: string; incluida: boolean }>;
  opciones: OpcionesDelLibro;
}>;

export type PlantillaDelBarrido = { file_id: string; filename: string; filas: number; status: number } & CamposDeEntregable;

type Registro = Record<string, unknown>;

function esRegistro(valor: unknown): valor is Registro {
  return Boolean(valor) && typeof valor === "object" && !Array.isArray(valor);
}

function escalar(valor: unknown): unknown {
  return Array.isArray(valor) && valor.length === 1 ? valor[0] : valor;
}

function texto(valor: unknown): string {
  const v = escalar(valor);
  if (typeof v === "string") return v.trim();
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return "";
}

function entero(valor: unknown): number {
  const v = escalar(valor);
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : Number.NaN;
  return Number.isFinite(n) ? Math.max(0, Math.trunc(n)) : 0;
}

function lista(valor: unknown): unknown[] {
  if (Array.isArray(valor)) return valor;
  return esRegistro(valor) && Object.keys(valor).length ? [valor] : [];
}

const CLASES: readonly ClaseDeStatus[] = ["efectiva", "pendiente", "no_contacto", "rechazo", "invalido"];

export function normalizarConfigTelefonica(valor: unknown): ConfigTelefonica {
  const o = esRegistro(valor) ? valor : {};
  const tel = entero(o.telefonos);
  const status = lista(o.status).flatMap((s): StatusDelBarrido[] => {
    if (!esRegistro(s)) return [];
    const etiqueta = texto(s.status);
    const clase = texto(s.clase) as ClaseDeStatus;
    return etiqueta
      ? [{ codigo: texto(s.codigo), status: etiqueta, clase: CLASES.includes(clase) ? clase : "pendiente", definicion: texto(s.definicion) }]
      : [];
  });
  const definiciones_estandar = lista(o.definiciones_estandar).flatMap((d): DefinicionEstandar[] => {
    if (!esRegistro(d)) return [];
    const codigo = texto(d.codigo);
    const definicion = texto(d.definicion);
    return codigo && definicion ? [{ codigo, status: texto(d.status), definicion }] : [];
  });
  const forma: FormaDelLibro = {
    llave: texto(o.llave) || "Código",
    estratos: lista(o.estratos).map(texto).filter(Boolean),
    telefonos: tel === 1 || tel === 3 || tel === 4 ? tel : 2,
    reemplazo: escalar(o.reemplazo) === true,
    observacion: texto(o.observacion) || "Observación",
    sensibles: lista(o.sensibles).map(texto).filter(Boolean),
    // Una configuración guardada antes de la etapa 4 no trae la clave: se lee apagada.
    telefono_encuesta: escalar(o.telefono_encuesta) === true,
  };
  return {
    campaign_id: texto(o.campaign_id),
    ...forma,
    muestra: entero(o.muestra),
    backup: entero(o.backup),
    responsables: lista(o.responsables).map(texto).filter(Boolean),
    responsables_del_padron: escalar(o.responsables_del_padron) === true,
    status,
    status_propio: escalar(o.status_propio) === true,
    definiciones_estandar,
    revision: entero(o.revision),
    lee_monitoreo: lista(o.lee_monitoreo).map(texto).filter(Boolean),
    barrido: normalizarEstadoDelBarrido(o.barrido),
    fecha_campo: texto(o.fecha_campo),
    enlace_encuesta: texto(o.enlace_encuesta),
    mas_informacion: texto(o.mas_informacion),
    speech_whatsapp: texto(o.speech_whatsapp),
    columnas: normalizarColumnasDelBarrido(o.columnas, columnasPorDefecto(forma)),
    opciones: normalizarOpcionesDelLibro(o.opciones, forma.estratos),
    ...normalizarRondas(o.rondas, o.ronda_actual),
  };
}

export async function apiMaterialTelefonicaConfig(campaignId: string): Promise<ConfigTelefonica> {
  const qs = new URLSearchParams({ id: campaignId });
  const ruta = `/api/recopiladores/campaigns/telefonica/config?${qs.toString()}`;
  return normalizarConfigTelefonica(await lecturaCompartida(ruta, async () => handle<unknown>(await apiFetch(ruta, { headers: headers() }))));
}

export async function apiMaterialTelefonicaGuardarConfig(campaignId: string, cambio: CambioTelefonico, expectedRevision: number): Promise<ConfigTelefonica> {
  return normalizarConfigTelefonica(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/telefonica/config", {
        method: "PUT",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, ...cambio, expected_revision: expectedRevision }),
      }),
    ),
  );
}

export async function apiMaterialTelefonicaPlantilla(campaignId: string): Promise<PlantillaDelBarrido> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/telefonica/plantilla", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
  const o = esRegistro(r) ? r : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió la plantilla.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename), filas: entero(o.filas), status: entero(o.status) };
}

// ---- La base de barrido llena con la selección de Cálculo de muestra -----------------------------------

export type ResumenBaseDeBarrido =
  | { disponible: false; motivo: string; codigo: string | null }
  | {
      disponible: true;
      casos: number;
      muestra: number;
      /** Casos de respaldo que van en el libro (sin responsable). */
      respaldo: number;
      /** Casos de respaldo de la selección que no van porque la campaña no usa reemplazo. */
      respaldoFuera: number;
      responsables: number;
    };

export type BaseDeBarrido = PlantillaDelBarrido & { casos: number; muestra: number; respaldo: number };

export function normalizarResumenBaseDeBarrido(r: unknown): ResumenBaseDeBarrido {
  const o = esRegistro(r) ? r : {};
  if (escalar(o.disponible) !== true) {
    return { disponible: false, motivo: texto(o.motivo) || "No hay selección de Cálculo de muestra.", codigo: texto(o.codigo) || null };
  }
  return {
    disponible: true,
    casos: entero(o.casos),
    muestra: entero(o.muestra),
    respaldo: entero(o.respaldo),
    respaldoFuera: entero(o.respaldo_fuera),
    responsables: entero(o.responsables),
  };
}

export async function apiMaterialTelefonicaBaseBarridoResumen(campaignId: string): Promise<ResumenBaseDeBarrido> {
  const qs = new URLSearchParams({ id: campaignId });
  return normalizarResumenBaseDeBarrido(
    await handle<unknown>(await apiFetch(`/api/recopiladores/campaigns/telefonica/base-barrido?${qs.toString()}`, { headers: headers() })),
  );
}

export async function apiMaterialTelefonicaBaseBarrido(campaignId: string): Promise<BaseDeBarrido> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/telefonica/base-barrido", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
  const o = esRegistro(r) ? r : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió la base de barrido.");
  return {
    ...camposDeEntregable(o), file_id, filename: texto(o.filename), filas: entero(o.casos), status: 0,
    casos: entero(o.casos), muestra: entero(o.muestra), respaldo: entero(o.respaldo),
  };
}

/** El Excel con lo que cambió desde la última entrega al equipo; al descargarlo, queda como entregado. */
export async function apiMaterialTelefonicaCambios(campaignId: string): Promise<PlantillaDelBarrido> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/telefonica/entrega/cambios", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
  const o = esRegistro(r) ? r : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió los cambios.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename), filas: entero(o.total), status: 0 };
}

// ---- La base de barrido en el Sheets del estudio (decisión de Gonzalo 2 nov 2026) ----------------------

export type AccionEnSheets = "sembrada" | "respetada";
export type PestanaSembrada = { hoja: string; accion: AccionEnSheets; filas: number };
export type BarridoEnSheets = { url: string; hojas: PestanaSembrada[]; columnas: string[]; sinSensibles: string[] };

export function normalizarBarridoEnSheets(r: unknown): BarridoEnSheets {
  const o = esRegistro(r) ? r : {};
  // R manda una lista de uno como escalar suelto (texto u objeto) y una vacía como `{}`.
  const lista = (v: unknown): unknown[] =>
    Array.isArray(v) ? v : typeof v === "string" ? [v] : esRegistro(v) && Object.keys(v).length ? [v] : [];
  const url = texto(o.url);
  if (!url) throw new Error("El backend no devolvió el Sheets.");
  return {
    url,
    hojas: lista(o.hojas).filter(esRegistro).map((h): PestanaSembrada => ({
      hoja: texto(h.hoja),
      accion: texto(h.accion) === "sembrada" ? "sembrada" : "respetada",
      filas: entero(h.filas),
    })).filter((h) => h.hoja),
    columnas: lista(o.columnas).map(texto).filter(Boolean),
    sinSensibles: lista(o.sin_sensibles).map(texto).filter(Boolean),
  };
}

/** Siembra en el Sheets del enlace las hojas del libro (Barrido, Información, Incidencias y las ocultas); una pestaña que ya existe no se toca. */
export async function apiMaterialTelefonicaSheets(campaignId: string, enlace: string, conCasos = false): Promise<BarridoEnSheets> {
  return normalizarBarridoEnSheets(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/telefonica/sheets", {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, enlace, con_casos: conCasos }),
      }),
    ),
  );
}

// ---- "Generar y subir a Drive": el libro en la carpeta del estudio (ADR 0155 §3, etapa 7) ----------------

/** La carpeta del estudio en Drive; lleva el nombre declarado en la Ficha del estudio. */
export type CarpetaDeDrive = { id: string; nombre: string; url: string };

/** Lo que agrega Drive a la siembra: si el documento se creó ahora, su carpeta y lo que Google no dejó hacer. */
export type EnDrive = { creado: boolean; carpeta: CarpetaDeDrive | null; avisos: string[] };

export type BarridoEnDrive = BarridoEnSheets & EnDrive & { spreadsheet_id: string; pestana: string };

/** Solo un enlace https se pinta como enlace. */
export function enlaceSeguro(valor: unknown): string {
  const t = texto(valor);
  return /^https:\/\//i.test(t) ? t : "";
}

export function normalizarCarpetaDeDrive(valor: unknown): CarpetaDeDrive | null {
  const o = esRegistro(valor) ? valor : {};
  const id = texto(o.id);
  const url = enlaceSeguro(o.url) || (id ? `https://drive.google.com/drive/folders/${encodeURIComponent(id)}` : "");
  return id || url ? { id, nombre: texto(o.nombre), url } : null;
}

/** Sin `creado`, `carpeta` ni `avisos` (backend anterior), la respuesta se lee como una siembra sin Drive. */
export function normalizarEnDrive(r: unknown): EnDrive {
  const o = esRegistro(r) ? r : {};
  const avisos = (typeof o.avisos === "string" ? [o.avisos] : lista(o.avisos)).map((a) => {
    const reg = esRegistro(a) ? a : null;
    return reg ? texto(reg.message) || texto(reg.mensaje) : texto(a);
  }).filter(Boolean);
  return { creado: escalar(o.creado) === true, carpeta: normalizarCarpetaDeDrive(o.carpeta), avisos };
}

export function normalizarBarridoEnDrive(r: unknown): BarridoEnDrive {
  const o = esRegistro(r) ? r : {};
  return { ...normalizarBarridoEnSheets(r), ...normalizarEnDrive(r), spreadsheet_id: texto(o.spreadsheet_id), pestana: texto(o.pestana) };
}

/**
 * Crea el libro de barrido como Sheets en la carpeta del estudio y lo siembra; si ya existe, siembra lo que falte
 * sin borrar nada. Con `conCasos`, una pestaña nueva nace con los casos. Errores: E_DRIVE_SIN_GOOGLE, E_DRIVE_SCOPE (reconectar), E_COLLECTION_TELEFONICA_DRIVE (502) y
 * E_COLLECTION_TELEFONICA_DRIVE_SIN_ESTUDIO (422).
 */
export async function apiMaterialTelefonicaSheetsDrive(campaignId: string, conCasos = false): Promise<BarridoEnDrive> {
  return normalizarBarridoEnDrive(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/telefonica/sheets/drive", {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, con_casos: conCasos }),
      }),
    ),
  );
}

// ---- El Sheets de barrido que Monitoreo ya lee (pedido de Gonzalo, 11-12) --------------------------------

/**
 * Toma como barrido de la campaña el Sheets que Monitoreo ya lee, sin escribir en él. Errores (409):
 * E_COLLECTION_BARRIDO_SIN_DOCUMENTO_DE_MONITOREO (sin barrido en Monitoreo o en más de un documento) y
 * E_COLLECTION_BARRIDO_YA_TIENE_DOCUMENTO.
 */
export async function apiMaterialTelefonicaBarridoAdoptar(campaignId: string): Promise<void> {
  await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/telefonica/barrido/adoptar", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
}

/** Deja de usar el Sheets del cliente: la campaña queda sin barrido y se puede construir uno propio. */
export async function apiMaterialTelefonicaBarridoSoltar(campaignId: string): Promise<void> {
  await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/telefonica/barrido/soltar", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
}

// ---- La base del cliente y las rondas (ADR 0156) ------------------------------------------------------

/** Un problema de lectura del Excel: no descarta la fila, la cuenta y la lista. */
export type ProblemaDeLectura = { tipo: string; filas: number[]; detalle: string };

export type VistaPreviaDeLaBase = { columnas: string[]; filas: Array<Record<string, string>> };

export type BaseDelCliente = {
  ronda: number;
  archivo: string;
  huella: string;
  leida_en: string;
  filas: number;
  muestra: number;
  respaldo: number;
  llave: string;
  /** Columnas de teléfono que trae el Excel. */
  telefonos: number;
  estratos: string[];
  otras_columnas: string[];
  problemas: ProblemaDeLectura[];
  /** Hasta cinco filas, tal como entran al libro de barrido. */
  vista_previa: VistaPreviaDeLaBase;
  /** Sin respaldo y sin columna Origen: todas las filas se leyeron como muestra. */
  origen_supuesto: boolean;
  /** Columnas del Excel que se eligieron para una columna de la campaña con otro nombre. */
  columnas_emparejadas: ColumnaEmparejada[];
  /** La hoja que se leyó; vacía en un CSV. */
  hoja: string;
  /** Lo que se decidió al leer el archivo: dónde está el encabezado, qué filas no son personas, celdas con dos números. */
  avisos: string[];
};

export type ColumnaEmparejada = { columna: string; del_excel: string };

/** Para qué se usa una columna del Excel: identifica el caso, dice si es de respaldo, es el nombre, un teléfono o un estrato. */
export type UsoDeColumna = "llave" | "nombre" | "telefono" | "origen" | "estrato" | "ninguno";

export type ColumnaDelExcel = {
  columna: string;
  /** El uso propuesto, por el nombre de la columna y sus valores. */
  uso: UsoDeColumna;
  motivo: string;
  /** Hasta tres valores distintos. */
  ejemplos: string[];
  /** Los teléfonos que trae una sola celda, como máximo. */
  numeros: number;
};

/** Las columnas de un Excel, o de la base que ya tiene la ronda, con el uso propuesto (`POST .../base-cliente/columnas`). */
export type ColumnasDelExcel = {
  archivo: string;
  hoja: string;
  /** Las hojas que traen contactos. Con más de una, se elige. */
  hojas: string[];
  avisos: string[];
  filas: number;
  columnas: ColumnaDelExcel[];
  /** Hay algo que confirmar antes de leer; con el mismo formato de la ronda anterior, no. */
  preguntar: boolean;
  telefonosMax: number;
};

export type EstadoBaseDelCliente =
  | { disponible: false; ronda: number; causa: string }
  | { disponible: true; base: BaseDelCliente };

export const FILAS_DE_VISTA_PREVIA = 5;

/** Nombres de columna: R manda una lista de uno como texto suelto. */
function textos(valor: unknown): string[] {
  return (typeof valor === "string" ? [valor] : lista(valor)).map(texto).filter(Boolean);
}
export const SIN_BASE_DEL_CLIENTE = "La ronda no tiene una base del cliente.";
export const SIN_LECTURA_DE_LA_BASE = "Esta versión de la app aún no lee la base del cliente.";

function vistaPrevia(valor: unknown): VistaPreviaDeLaBase {
  const columnas: string[] = [];
  const filas = lista(valor).filter(esRegistro).slice(0, FILAS_DE_VISTA_PREVIA).map((r) => {
    const fila: Record<string, string> = {};
    for (const [clave, v] of Object.entries(r)) {
      if (!clave) continue;
      if (!columnas.includes(clave)) columnas.push(clave);
      fila[clave] = texto(v);
    }
    return fila;
  });
  return { columnas, filas };
}

/** El resumen que mandan GET y POST. Sin archivo ni filas leídas, la ronda no tiene base. */
export function normalizarBaseDelCliente(valor: unknown, rondaPedida = 1): EstadoBaseDelCliente {
  const o = esRegistro(valor) ? valor : {};
  const ronda = entero(o.ronda) || rondaPedida;
  const archivo = texto(o.archivo);
  const filas = entero(o.filas);
  if (escalar(o.disponible) === false || (!archivo && filas === 0)) {
    return { disponible: false, ronda, causa: texto(o.motivo) || SIN_BASE_DEL_CLIENTE };
  }
  const tel = escalar(o.telefonos);
  const problemas = lista(o.problemas).flatMap((p): ProblemaDeLectura[] => {
    if (!esRegistro(p)) return [];
    const tipo = texto(p.tipo);
    const detalle = texto(p.detalle);
    if (!tipo && !detalle) return [];
    const filasAfectadas = [...new Set(lista(p.filas).map(entero).filter((n) => n > 0))].sort((a, b) => a - b);
    return [{ tipo, filas: filasAfectadas, detalle }];
  });
  return {
    disponible: true,
    base: {
      ronda,
      archivo,
      huella: texto(o.huella),
      leida_en: texto(o.leida_en),
      filas,
      muestra: entero(o.muestra),
      respaldo: entero(o.respaldo),
      llave: texto(o.llave),
      // Un conteo o los nombres de las columnas de teléfono (uno solo llega como texto suelto).
      telefonos: Array.isArray(tel) ? tel.map(texto).filter(Boolean).length
        : typeof tel === "string" && tel.trim() && !Number.isFinite(Number(tel)) ? 1 : entero(tel),
      estratos: textos(o.estratos),
      otras_columnas: textos(o.otras_columnas),
      problemas,
      vista_previa: vistaPrevia(o.vista_previa),
      origen_supuesto: escalar(o.origen_supuesto) === true,
      hoja: texto(o.hoja),
      avisos: textos(o.avisos),
      columnas_emparejadas: lista(o.columnas_emparejadas).flatMap((c): ColumnaEmparejada[] => {
        if (!esRegistro(c)) return [];
        const columna = texto(c.columna);
        const delExcel = texto(c.del_excel);
        return columna && delExcel ? [{ columna, del_excel: delExcel }] : [];
      }),
    },
  };
}

const USOS: readonly UsoDeColumna[] = ["llave", "nombre", "telefono", "origen", "estrato", "ninguno"];

export function normalizarColumnasDelExcel(valor: unknown): ColumnasDelExcel {
  const o = esRegistro(valor) ? valor : {};
  const columnas = lista(o.propuesta).flatMap((c): ColumnaDelExcel[] => {
    if (!esRegistro(c)) return [];
    const columna = texto(c.columna);
    const uso = texto(c.uso) as UsoDeColumna;
    return columna ? [{ columna, uso: USOS.includes(uso) ? uso : "ninguno", motivo: texto(c.motivo), ejemplos: textos(c.ejemplos), numeros: entero(c.numeros) || 1 }] : [];
  });
  return {
    archivo: texto(o.archivo),
    hoja: texto(o.hoja),
    hojas: textos(o.hojas),
    avisos: textos(o.avisos),
    filas: entero(o.filas),
    columnas,
    preguntar: columnas.length > 0 && escalar(o.preguntar) !== false,
    telefonosMax: entero(o.telefonos_max) || 4,
  };
}

/** Una ruta que este backend aún no tiene (404 de plumber, sin código de dominio). */
function rutaAusente(e: unknown): boolean {
  return e instanceof ApiError && e.code === "HTTP_404";
}

const RUTA_BASE = "/api/recopiladores/campaigns/telefonica/base-cliente";

/** La base de una ronda. Sin la ruta (versión anterior del backend), la ronda se muestra sin base y con la causa. */
export async function apiMaterialTelefonicaBaseCliente(campaignId: string, ronda: number): Promise<EstadoBaseDelCliente> {
  const qs = new URLSearchParams({ id: campaignId, ronda: String(ronda) });
  try {
    return normalizarBaseDelCliente(await handle<unknown>(await apiFetch(`${RUTA_BASE}?${qs.toString()}`, { headers: headers() })), ronda);
  } catch (e: unknown) {
    if (rutaAusente(e)) return { disponible: false, ronda, causa: SIN_LECTURA_DE_LA_BASE };
    throw e;
  }
}

async function pedirBaseCliente(ruta: string, cuerpo: Record<string, unknown>, archivo: File | null): Promise<unknown> {
  const subido = archivo ? { file_id: (await apiUpload(archivo, "telefonica_base_cliente")).file_id } : {};
  return handle<unknown>(
    await apiFetch(ruta, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ ...cuerpo, ...subido }),
    }),
  );
}

/**
 * Lee la base del cliente: R la valida, la guarda en el .pulso y devuelve el resumen. `usos` dice para qué es cada
 * columna y deja configurada la campaña. Sin `archivo`, los usos se aplican a la base que la ronda ya tiene.
 */
export async function apiMaterialTelefonicaSubirBaseCliente(
  campaignId: string,
  ronda: number,
  archivo: File | null,
  usos?: Readonly<Record<string, UsoDeColumna>>,
  hoja?: string,
): Promise<EstadoBaseDelCliente> {
  const r = await pedirBaseCliente(RUTA_BASE, { id: campaignId, ronda, ...(usos ? { usos } : {}), ...(hoja ? { hoja } : {}) }, archivo);
  const leida = normalizarBaseDelCliente(r, ronda);
  if (!leida.disponible) throw new Error(leida.causa === SIN_BASE_DEL_CLIENTE ? "El Excel no trae filas para leer." : leida.causa);
  return leida;
}

/** Las columnas del Excel con el uso propuesto; sin `archivo`, las de la base que la ronda ya tiene. No guarda nada. */
export async function apiMaterialTelefonicaColumnasBaseCliente(campaignId: string, ronda: number, archivo: File | null, hoja?: string): Promise<ColumnasDelExcel> {
  return normalizarColumnasDelExcel(await pedirBaseCliente(`${RUTA_BASE}/columnas`, { id: campaignId, ronda, ...(hoja ? { hoja } : {}) }, archivo));
}

export async function apiMaterialTelefonicaQuitarBaseCliente(campaignId: string, ronda: number): Promise<void> {
  await handle<unknown>(
    await apiFetch(RUTA_BASE, {
      method: "DELETE",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId, ronda }),
    }),
  );
}

export type FormatoDeLaBase = { file_id: string; filename: string } & CamposDeEntregable;

/** El formato en Excel con las columnas que pide el barrido; sin datos personales. */
export async function apiMaterialTelefonicaFormatoBaseCliente(campaignId: string): Promise<FormatoDeLaBase> {
  const r = await handle<unknown>(
    await apiFetch(`${RUTA_BASE}/formato`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
  const o = esRegistro(r) ? r : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("No llegó el formato de la base del cliente.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename) };
}

/** Abre la ronda siguiente: copia status, operadores, columnas, opciones y asignación; la base se sube de nuevo. */
export async function apiMaterialTelefonicaNuevaRonda(campaignId: string): Promise<void> {
  await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/telefonica/rondas", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
}

/** Quita la ronda en curso, mientras no tiene base, y vuelve a abrir la anterior. */
export async function apiMaterialTelefonicaQuitarRonda(campaignId: string): Promise<void> {
  await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/telefonica/rondas", {
      method: "DELETE",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
}
