/**
 * Histórico con varios estudios en Cálculo de muestra de aulas (ADR 0146).
 *
 * Contrato HTTP del router `api/R/router_calc_muestra_historico.R`:
 * - GET    /api/calc-muestra/historico                 → {ok, historico}
 * - POST   /api/calc-muestra/historico/estudios        → {ok, historico, state}
 * - GET    /api/calc-muestra/historico/estudios/<id>   → {ok, estudio}
 * - DELETE /api/calc-muestra/historico/estudios/<id>   → {ok, historico, state}
 * - POST   /api/calc-muestra/historico/referencia      → {ok, historico, state}
 * - POST   /api/calc-muestra/historico/efectividad     → {ok, historico, state}
 *
 * El normalizador es defensivo y cierra en falso (patrón
 * `normalizeCalcMuestraReferenciaAsistencia`): jsonlite desempaca los
 * escalares, pero un vector de uno puede llegar como arreglo; `NULL` llega
 * como `{}` y `NA` como `null` (serializer con `na = "null"`). Si la lista de
 * estudios, la referencia o el modo no cumplen el contrato, el histórico entero
 * es `null`: la pantalla no muestra una tasa que no pudo leer.
 *
 * Los rótulos ("Rendimiento", "Ajuste por facultad") viven en la pantalla; los
 * identificadores del motor (`efectividad_modo`, `efectividad_por_facultad`) se
 * conservan aquí tal cual.
 */
import { ApiError, apiFetch, handle, headers } from "./core";
import {
  normalizeCalcMuestraReferenciaAsistencia,
  type CalcMuestraAulasState,
  type CalcMuestraReferenciaAsistencia,
} from "./calcMuestra";

export const CALC_MUESTRA_HISTORICO_SCHEMA = "calc_muestra_estudios_anteriores/v1";

export const CALC_MUESTRA_HISTORICO_MODOS = ["referencia", "promedio", "por_facultad"] as const;
export type CalcMuestraHistoricoModo = (typeof CALC_MUESTRA_HISTORICO_MODOS)[number];

export type CalcMuestraHistoricoArchivo = {
  file_id: string;
  file_name: string;
  sheet_name: string;
};

/** Σ efectivas / Σ elegibles sobre todas las aulas aplicadas del estudio ("Total del estudio"). */
export type CalcMuestraHistoricoTotal = {
  efectivas: number;
  elegibles: number;
  tasa: number | null;
  k: number;
};

/** Resumen de un estudio anterior (D-5 b: sin su agregado). */
export type CalcMuestraHistoricoEstudio = {
  id: string;
  nombre: string;
  /** Año declarado; `null` si no se declaró (la carga vieja no lo pedía). */
  anio: number | null;
  archivo: CalcMuestraHistoricoArchivo;
  cargado_en: string;
  es_referencia: boolean;
  /** `elegibles` o `matriculados` (ADR 0146 punto 7). */
  denominador: string;
  agregado_hash: string;
  aulas_aplicadas: number;
  sin_aulas_utilizables: boolean;
  total_estudio: CalcMuestraHistoricoTotal;
  /**
   * Cifras de la lectura del estudio (rondas 5 a 7 del motor). Todas
   * opcionales: NA, null o ausente es `null`, nunca cero, y no invalidan el
   * estudio. La pantalla todavía no las usa (el contrato se cierra en la ronda 7).
   */
  lectura: CalcMuestraHistoricoLectura;
  /**
   * Cuotas del estudio cuya facultad no tiene pareja en el marco (o viene de
   * una facultad dividida): completan la meta por cuotas. Ronda 9 del motor.
   */
  metas_sin_pareja: CalcMuestraHistoricoMetaSinPareja[];
};

export type CalcMuestraHistoricoMetaSinPareja = {
  facultad_origen: string;
  meta: number | null;
  logradas: number | null;
  motivo: "sin_pareja" | "dividida";
};

export type CalcMuestraHistoricoLectura = {
  meta: number | null;
  /** "diseno", "cuotas", "cuotas_parcial" o "sin_dato"; otro valor se lee como `null`. */
  meta_origen: string | null;
  logrado: number | null;
  logrado_origen: string | null;
  /** Logrado menos meta, con signo (negativa es déficit). */
  diferencia_meta: number | null;
  cumplimiento: number | null;
  /** La sobremuestra que el estudio planificó en su diseño (otra cifra que la diferencia). */
  sobremuestra_planificada: number | null;
  aulas_sin_observar: number | null;
  /** Tri-estado: `null` es "no se sabe", nunca "completa". */
  lectura_incompleta: boolean | null;
  /** Texto con la base de cada cifra (`lectura_bases`). */
  bases: Record<string, string> | null;
};

/** Celda facultad por estudio: rendimiento con su k. */
export type CalcMuestraHistoricoCelda = {
  estudio_id: string;
  tasa: number | null;
  k: number;
  efectivas: number;
  elegibles: number;
  /** F de ese estudio solo; `null` si no alcanza k o sale de rango. */
  multiplicador: number | null;
  insuficiente: boolean;
  /** Meta de la facultad en ese estudio (opcional, ronda 7). */
  meta: number | null;
  meta_logradas: number | null;
  meta_k: number | null;
  meta_motivo: string | null;
};

export type CalcMuestraHistoricoUsa = {
  origen: CalcMuestraHistoricoModo;
  estudios: string[];
  /** Solo con modo "por_facultad". */
  eleccion: "elegida" | "por_defecto" | null;
  tasa: number | null;
  /** F que entra al cálculo; 1 cuando no se aplica. */
  multiplicador: number;
  k: number;
  aplicado: boolean;
  /**
   * El marco declara la tasa a mano (sello declarado): el histórico no se
   * aplica y `multiplicador` es lo que daría. El motor pone `aplicado = FALSE`.
   */
  declarado: boolean;
  /** `k_insuficiente`, `fuera_de_rango`, `sin_aulas`, `sin_estudios`, `denominador_distinto`. */
  motivo: string | null;
};

export type CalcMuestraHistoricoFacultad = {
  facultad: string;
  clave: string;
  por_estudio: CalcMuestraHistoricoCelda[];
  promedio: { tasa: number | null; k: number; estudios: string[] };
  usa: CalcMuestraHistoricoUsa;
  signos_opuestos: boolean;
};

export type CalcMuestraHistoricoAdvertencia = {
  tipo: string;
  mensaje: string;
  /** Solo en `equivalencia_sin_destino`. */
  facultad_origen: string | null;
  facultad_marco: string | null;
  estudio_id: string | null;
  clave: string | null;
  facultad: string | null;
  k: number | null;
};

export type CalcMuestraHistoricoTotalPorEstudio = CalcMuestraHistoricoTotal & {
  estudio_id: string;
  denominador: string;
};

export type CalcMuestraHistoricoEfectividad = {
  modo: CalcMuestraHistoricoModo;
  referencia_id: string | null;
  k_minimo: number;
  estudios_en_uso: string[];
  curva_origen: string;
  periodo: string;
  firma: string;
  facultades: CalcMuestraHistoricoFacultad[];
  no_emparejadas: CalcMuestraHistoricoFacultad[];
  totales_por_estudio: CalcMuestraHistoricoTotalPorEstudio[];
  advertencias: CalcMuestraHistoricoAdvertencia[];
};

export const CALC_MUESTRA_HISTORICO_SELLO_ESTADOS = ["sin_marco", "vigente", "desfasado", "declarado"] as const;
export type CalcMuestraHistoricoSelloEstado = (typeof CALC_MUESTRA_HISTORICO_SELLO_ESTADOS)[number];

/**
 * `sin_historico` (ronda 5): sello anterior al ADR 0146 en un proyecto sin
 * ningún estudio cargado; al cargar el primero pasa a `sello_anterior`.
 */
export const CALC_MUESTRA_HISTORICO_DECLARACIONES = ["tasa_unica", "por_facultad", "sello_anterior", "sin_historico"] as const;
export type CalcMuestraHistoricoDeclaracion = (typeof CALC_MUESTRA_HISTORICO_DECLARACIONES)[number];

export type CalcMuestraHistoricoSello = {
  estado: CalcMuestraHistoricoSelloEstado;
  /** Qué declaró a mano el marco cuando el sello no deriva del histórico; `null` si nada. */
  declaracion: CalcMuestraHistoricoDeclaracion | null;
  /** Solo con `declaracion = "tasa_unica"`. */
  tasa_unica: number | null;
  origen_marco: string;
  reconstruir_marco: boolean;
  firma_marco: string | null;
  firma_vigente: string | null;
};

export type CalcMuestraHistoricoEleccion = {
  facultad_clave: string;
  facultad: string;
  estudio_id: string;
};

export type CalcMuestraHistoricoEquivalencia = {
  estudio_id: string;
  facultad_origen: string;
  facultad_marco: string;
};

export type CalcMuestraHistorico = {
  schema: typeof CALC_MUESTRA_HISTORICO_SCHEMA;
  /** Renombres y fusiones de facultad por estudio (D16). */
  equivalencias: CalcMuestraHistoricoEquivalencia[];
  referencia_id: string | null;
  efectividad_modo: CalcMuestraHistoricoModo;
  eleccion_por_facultad: CalcMuestraHistoricoEleccion[];
  estudios: CalcMuestraHistoricoEstudio[];
  /** `null` si el bloque no llegó o no cumple el contrato (GET /state lo omite a veces). */
  efectividad_por_facultad: CalcMuestraHistoricoEfectividad | null;
  sello: CalcMuestraHistoricoSello | null;
};

/** Un estudio con su agregado completo (GET /historico/estudios/<id>). */
export type CalcMuestraHistoricoDetalle = CalcMuestraHistoricoEstudio & {
  referencia_asistencia: CalcMuestraReferenciaAsistencia;
};

// ---------------------------------------------------------------------------
// Lectores defensivos
// ---------------------------------------------------------------------------

const unwrap = (v: unknown): unknown => (Array.isArray(v) && v.length === 1 ? v[0] : v);

const esVacioR = (v: unknown): boolean =>
  v == null ||
  (typeof v === "object" && !Array.isArray(v) && Object.keys(v as object).length === 0) ||
  (Array.isArray(v) && v.length === 0);

function asRecord(v: unknown): Record<string, unknown> | null {
  const u = unwrap(v);
  return u && typeof u === "object" && !Array.isArray(u) ? (u as Record<string, unknown>) : null;
}

/** Lista de R: arreglo, objeto suelto (lista de uno desempacada) o nada. */
function asList(v: unknown): unknown[] {
  if (esVacioR(v)) return [];
  return Array.isArray(v) ? v : [v];
}

function asText(v: unknown): string | null {
  const u = unwrap(v);
  if (esVacioR(u)) return null;
  if (typeof u !== "string") return null;
  const t = u.trim();
  if (!t || t.toUpperCase() === "NA") return null;
  return t;
}

function asNumber(v: unknown): number | null {
  const u = unwrap(v);
  if (typeof u === "number") return Number.isFinite(u) ? u : null;
  if (typeof u === "string" && u.trim() && u.trim().toUpperCase() !== "NA") {
    const n = Number(u);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

function asCount(v: unknown): number | null {
  const n = asNumber(v);
  return n != null && Number.isInteger(n) && n >= 0 ? n : null;
}

function asBool(v: unknown): boolean | null {
  const u = unwrap(v);
  return typeof u === "boolean" ? u : null;
}

function asTextList(v: unknown): string[] {
  return asList(v).map(asText).filter((t): t is string => t != null);
}

function asModo(v: unknown): CalcMuestraHistoricoModo | null {
  const t = asText(v);
  return t && (CALC_MUESTRA_HISTORICO_MODOS as readonly string[]).includes(t)
    ? (t as CalcMuestraHistoricoModo)
    : null;
}

/** Año de cuatro cifras o `null`. */
function asAnio(v: unknown): number | null {
  const n = asNumber(v);
  return n != null && Number.isInteger(n) && n >= 1900 && n <= 2100 ? n : null;
}

function leerTotal(raw: unknown): CalcMuestraHistoricoTotal | null {
  const r = asRecord(raw);
  if (!r) return null;
  const k = asCount(r.k);
  const efectivas = asNumber(r.efectivas);
  const elegibles = asNumber(r.elegibles);
  if (k == null || efectivas == null || elegibles == null) return null;
  return { efectivas, elegibles, tasa: asNumber(r.tasa), k };
}

const META_ORIGENES = ["diseno", "cuotas", "cuotas_parcial", "sin_dato"];

/** Opcional y tolerante: un campo ausente o ilegible es `null`, no rompe el estudio. */
function leerLectura(r: Record<string, unknown>): CalcMuestraHistoricoLectura {
  const basesCrudas = asRecord(r.lectura_bases);
  let bases: Record<string, string> | null = null;
  if (basesCrudas) {
    bases = {};
    for (const [k, v] of Object.entries(basesCrudas)) {
      const t = asText(v);
      if (t) bases[k] = t;
    }
  }
  const metaOrigen = asText(r.meta_origen);
  return {
    meta: asNumber(r.meta),
    meta_origen: metaOrigen && META_ORIGENES.includes(metaOrigen) ? metaOrigen : null,
    logrado: asNumber(r.logrado),
    logrado_origen: asText(r.logrado_origen),
    diferencia_meta: asNumber(r.diferencia_meta),
    cumplimiento: asNumber(r.cumplimiento),
    sobremuestra_planificada: asNumber(r.sobremuestra_planificada),
    aulas_sin_observar: asNumber(r.aulas_sin_observar),
    lectura_incompleta: asBool(r.lectura_incompleta),
    bases,
  };
}

function leerEstudio(raw: unknown): CalcMuestraHistoricoEstudio | null {
  const r = asRecord(raw);
  if (!r) return null;
  const id = asText(r.id);
  const nombre = asText(r.nombre);
  const aulas = asCount(r.aulas_aplicadas);
  const total = leerTotal(r.total_estudio);
  const esRef = asBool(r.es_referencia);
  if (!id || !nombre || aulas == null || !total || esRef == null) return null;
  const archivo = asRecord(r.archivo) ?? {};
  return {
    id,
    nombre,
    anio: asAnio(r.anio),
    archivo: {
      file_id: asText(archivo.file_id) ?? "",
      file_name: asText(archivo.file_name) ?? "",
      sheet_name: asText(archivo.sheet_name) ?? "",
    },
    cargado_en: asText(r.cargado_en) ?? "",
    es_referencia: esRef,
    denominador: asText(r.denominador) ?? "",
    agregado_hash: asText(r.agregado_hash) ?? "",
    aulas_aplicadas: aulas,
    sin_aulas_utilizables: asBool(r.sin_aulas_utilizables) ?? aulas === 0,
    total_estudio: total,
    lectura: leerLectura(r),
    metas_sin_pareja: asList(r.metas_sin_pareja).flatMap((it) => {
      const m = asRecord(it);
      const facultad_origen = m ? asText(m.facultad_origen) : null;
      if (!m || !facultad_origen) return [];
      return [{
        facultad_origen,
        meta: asNumber(m.meta),
        logradas: asNumber(m.logradas),
        motivo: asText(m.motivo) === "dividida" ? ("dividida" as const) : ("sin_pareja" as const),
      }];
    }),
  };
}

function leerCelda(raw: unknown): CalcMuestraHistoricoCelda | null {
  const r = asRecord(raw);
  if (!r) return null;
  const estudio_id = asText(r.estudio_id);
  const k = asCount(r.k);
  if (!estudio_id || k == null) return null;
  return {
    estudio_id,
    tasa: asNumber(r.tasa),
    k,
    efectivas: asNumber(r.efectivas) ?? 0,
    elegibles: asNumber(r.elegibles) ?? 0,
    multiplicador: asNumber(r.multiplicador),
    insuficiente: asBool(r.insuficiente) ?? false,
    meta: asNumber(r.meta),
    meta_logradas: asNumber(r.meta_logradas),
    meta_k: asNumber(r.meta_k),
    meta_motivo: asText(r.meta_motivo),
  };
}

function leerUsa(raw: unknown): CalcMuestraHistoricoUsa | null {
  const r = asRecord(raw);
  if (!r) return null;
  const origen = asModo(r.origen);
  const multiplicador = asNumber(r.multiplicador);
  const k = asCount(r.k);
  const aplicado = asBool(r.aplicado);
  if (!origen || multiplicador == null || k == null || aplicado == null) return null;
  const eleccion = asText(r.eleccion);
  return {
    origen,
    estudios: asTextList(r.estudios),
    eleccion: eleccion === "elegida" || eleccion === "por_defecto" ? eleccion : null,
    tasa: asNumber(r.tasa),
    multiplicador,
    k,
    aplicado,
    // Ronda 3 manda `declarado = TRUE`; desde la ronda 4 también `motivo = "declarado"`.
    declarado: asBool(r.declarado) ?? asText(r.motivo) === "declarado",
    motivo: asText(r.motivo),
  };
}

function leerFacultad(raw: unknown): CalcMuestraHistoricoFacultad | null {
  const r = asRecord(raw);
  if (!r) return null;
  const facultad = asText(r.facultad);
  const clave = asText(r.clave);
  const usa = leerUsa(r.usa);
  if (!facultad || !clave || !usa) return null;
  const celdas = asList(r.por_estudio).map(leerCelda);
  if (celdas.some((c) => c == null)) return null;
  const prom = asRecord(r.promedio) ?? {};
  return {
    facultad,
    clave,
    por_estudio: celdas as CalcMuestraHistoricoCelda[],
    promedio: {
      tasa: asNumber(prom.tasa),
      k: asCount(prom.k) ?? 0,
      estudios: asTextList(prom.estudios),
    },
    usa,
    signos_opuestos: asBool(r.signos_opuestos) ?? false,
  };
}

function leerAdvertencia(raw: unknown): CalcMuestraHistoricoAdvertencia | null {
  const r = asRecord(raw);
  if (!r) return null;
  const tipo = asText(r.tipo);
  const mensaje = asText(r.mensaje);
  if (!tipo || !mensaje) return null;
  return {
    tipo,
    mensaje,
    facultad_origen: asText(r.facultad_origen),
    facultad_marco: asText(r.facultad_marco),
    estudio_id: asText(r.estudio_id),
    clave: asText(r.clave),
    facultad: asText(r.facultad),
    k: asCount(r.k),
  };
}

function leerEfectividad(raw: unknown): CalcMuestraHistoricoEfectividad | null {
  const r = asRecord(raw);
  if (!r) return null;
  const modo = asModo(r.modo);
  const kMin = asCount(r.k_minimo);
  if (!modo || kMin == null) return null;
  const facultades = asList(r.facultades).map(leerFacultad);
  const noEmp = asList(r.no_emparejadas).map(leerFacultad);
  if (facultades.some((f) => f == null) || noEmp.some((f) => f == null)) return null;
  const totales: CalcMuestraHistoricoTotalPorEstudio[] = [];
  for (const t of asList(r.totales_por_estudio)) {
    const tr = asRecord(t);
    const base = leerTotal(t);
    const id = tr ? asText(tr.estudio_id) : null;
    if (!tr || !base || !id) return null;
    totales.push({ ...base, estudio_id: id, denominador: asText(tr.denominador) ?? "" });
  }
  const curva = asRecord(r.curva);
  return {
    modo,
    referencia_id: asText(r.referencia_id),
    k_minimo: kMin,
    estudios_en_uso: asTextList(r.estudios_en_uso),
    curva_origen: (curva && asText(curva.origen)) ?? "",
    periodo: asText(r.periodo) ?? "",
    firma: asText(r.firma) ?? "",
    facultades: facultades as CalcMuestraHistoricoFacultad[],
    no_emparejadas: noEmp as CalcMuestraHistoricoFacultad[],
    totales_por_estudio: totales,
    // Una advertencia ilegible se descarta: no decide ninguna cifra.
    advertencias: asList(r.advertencias)
      .map(leerAdvertencia)
      .filter((a): a is CalcMuestraHistoricoAdvertencia => a != null),
  };
}

function leerSello(raw: unknown): CalcMuestraHistoricoSello | null {
  const r = asRecord(raw);
  if (!r) return null;
  const estado = asText(r.estado);
  if (!estado || !(CALC_MUESTRA_HISTORICO_SELLO_ESTADOS as readonly string[]).includes(estado)) return null;
  // `declaracion` es opcional, pero si llega tiene que ser uno de los conocidos o
  // nulo: un valor desconocido deja el sello ilegible (cierra en falso).
  const declaracionCruda = unwrap(r.declaracion);
  const declaracion = asText(declaracionCruda);
  if (!esVacioR(declaracionCruda) && !(declaracion && (CALC_MUESTRA_HISTORICO_DECLARACIONES as readonly string[]).includes(declaracion))) {
    return null;
  }
  return {
    estado: estado as CalcMuestraHistoricoSelloEstado,
    declaracion: (declaracion as CalcMuestraHistoricoDeclaracion | null) ?? null,
    tasa_unica: declaracion === "tasa_unica" ? asNumber(r.tasa_unica) : null,
    origen_marco: asText(r.origen_marco) ?? "",
    reconstruir_marco: asBool(r.reconstruir_marco) ?? estado === "desfasado",
    firma_marco: asText(r.firma_marco),
    firma_vigente: asText(r.firma_vigente),
  };
}

/**
 * El histórico publicado por el motor, o `null` si no cumple el contrato.
 * Cierra en falso ante: esquema distinto, modo desconocido, un estudio sin id,
 * nombre, aulas o total, ids repetidos, más de una referencia o una referencia
 * que no está en la lista.
 */
export function normalizeCalcMuestraHistorico(raw: unknown): CalcMuestraHistorico | null {
  const root = asRecord(raw);
  if (!root) return null;
  if (asText(root.schema) !== CALC_MUESTRA_HISTORICO_SCHEMA) return null;
  const modo = asModo(root.efectividad_modo);
  if (!modo) return null;
  if (root.estudios !== undefined && !Array.isArray(root.estudios) && !esVacioR(root.estudios) && !asRecord(root.estudios)) {
    return null;
  }
  const estudios = asList(root.estudios).map(leerEstudio);
  if (estudios.some((e) => e == null)) return null;
  const lista = estudios as CalcMuestraHistoricoEstudio[];
  const ids = lista.map((e) => e.id);
  if (new Set(ids).size !== ids.length) return null;
  const referenciaId = asText(root.referencia_id);
  if (lista.length > 0) {
    if (!referenciaId || !ids.includes(referenciaId)) return null;
  } else if (referenciaId) {
    return null;
  }
  // `es_referencia` se deriva de `referencia_id` en el motor: si no coincide,
  // el payload está roto.
  if (lista.some((e) => e.es_referencia !== (e.id === referenciaId))) return null;
  const eleccion: CalcMuestraHistoricoEleccion[] = [];
  for (const it of asList(root.eleccion_por_facultad)) {
    const r = asRecord(it);
    const clave = r ? asText(r.facultad_clave) : null;
    const estudioId = r ? asText(r.estudio_id) : null;
    if (!r || !clave || !estudioId) continue;
    eleccion.push({ facultad_clave: clave, facultad: asText(r.facultad) ?? "", estudio_id: estudioId });
  }
  const equivalencias: CalcMuestraHistoricoEquivalencia[] = [];
  for (const it of asList(root.equivalencias)) {
    const r = asRecord(it);
    const estudio_id = r ? asText(r.estudio_id) : null;
    const facultad_origen = r ? asText(r.facultad_origen) : null;
    const facultad_marco = r ? asText(r.facultad_marco) : null;
    if (!estudio_id || !facultad_origen || !facultad_marco || !ids.includes(estudio_id)) continue;
    equivalencias.push({ estudio_id, facultad_origen, facultad_marco });
  }
  return {
    schema: CALC_MUESTRA_HISTORICO_SCHEMA,
    equivalencias,
    referencia_id: referenciaId,
    efectividad_modo: modo,
    eleccion_por_facultad: eleccion,
    estudios: lista,
    efectividad_por_facultad: leerEfectividad(root.efectividad_por_facultad),
    sello: leerSello(root.sello),
  };
}

/** Detalle de un estudio, o `null` si el resumen o su agregado no cumplen el contrato. */
export function normalizeCalcMuestraHistoricoDetalle(raw: unknown): CalcMuestraHistoricoDetalle | null {
  const resumen = leerEstudio(raw);
  const r = asRecord(raw);
  if (!resumen || !r) return null;
  const referencia = normalizeCalcMuestraReferenciaAsistencia(r.referencia_asistencia);
  if (!referencia) return null;
  return { ...resumen, referencia_asistencia: referencia };
}

// ---------------------------------------------------------------------------
// Errores con detalle
// ---------------------------------------------------------------------------

/** `ApiError` con los `details` del motor (motivo del 409, campo del 400). */
export class CalcMuestraHistoricoError extends ApiError {
  readonly details: Record<string, unknown> | null;
  /** El mensaje del motor tal cual, sin el código que `ApiError` le añade. */
  readonly mensajeMotor: string;
  constructor(code: string, message: string, details: Record<string, unknown> | null) {
    super(code, message);
    this.name = "CalcMuestraHistoricoError";
    this.details = details;
    this.mensajeMotor = message;
  }
}

async function pedir<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await apiFetch(path, init);
  if (res.ok) return handle<T>(res);
  const copia = res.clone();
  try {
    return await handle<T>(res);
  } catch (e) {
    if (!(e instanceof ApiError)) throw e;
    let details: Record<string, unknown> | null = null;
    let message = "";
    try {
      const body = asRecord(await copia.json());
      const error = body ? asRecord(body.error) : null;
      details = error ? asRecord(error.details) : null;
      message = (error && asText(error.message)) ?? "";
    } catch {
      details = null;
    }
    throw new CalcMuestraHistoricoError(e.code, message || "El motor rechazó la operación.", details);
  }
}

// ---------------------------------------------------------------------------
// Funciones de API
// ---------------------------------------------------------------------------

const INVALIDO = "El motor devolvió un histórico de estudios anteriores que no se pudo leer.";

/** Lo que devuelve toda mutación: el histórico y lo que cambió del state. */
export type CalcMuestraHistoricoMutacion = {
  historico: CalcMuestraHistorico;
  /** Copia del estudio de referencia que leen los demás consumidores (D-4 a). */
  referencia_asistencia: CalcMuestraReferenciaAsistencia | null;
  aulas: CalcMuestraAulasState | null;
};

function leerMutacion(response: { historico?: unknown; state?: unknown }): CalcMuestraHistoricoMutacion {
  const historico = normalizeCalcMuestraHistorico(response.historico);
  if (!historico) throw new Error(INVALIDO);
  const state = asRecord(response.state);
  const aulas = state ? asRecord(state.aulas) : null;
  return {
    historico,
    referencia_asistencia: state ? normalizeCalcMuestraReferenciaAsistencia(state.referencia_asistencia) : null,
    aulas: aulas ? (aulas as unknown as CalcMuestraAulasState) : null,
  };
}

const JSON_HEADERS = () => headers({ "Content-Type": "application/json" });

export async function apiCalcMuestraHistorico(): Promise<CalcMuestraHistorico> {
  const response = await pedir<{ ok: true; historico: unknown }>("/api/calc-muestra/historico", {
    headers: headers(),
  });
  const historico = normalizeCalcMuestraHistorico(response.historico);
  if (!historico) throw new Error(INVALIDO);
  return historico;
}

export type CalcMuestraHistoricoAgregarInput = {
  archivo_file_id: string;
  archivo_sheet?: string;
  nombre: string;
  anio?: number | null;
  filtros_corte?: Record<string, unknown>;
};

export async function apiCalcMuestraHistoricoAgregar(
  input: CalcMuestraHistoricoAgregarInput,
): Promise<CalcMuestraHistoricoMutacion> {
  const body: Record<string, unknown> = {
    archivo_file_id: input.archivo_file_id,
    nombre: input.nombre,
  };
  if (input.archivo_sheet) body.archivo_sheet = input.archivo_sheet;
  if (input.anio != null) body.anio = input.anio;
  if (input.filtros_corte) body.filtros_corte = input.filtros_corte;
  return leerMutacion(
    await pedir<{ ok: true; historico: unknown; state: unknown }>("/api/calc-muestra/historico/estudios", {
      method: "POST",
      headers: JSON_HEADERS(),
      body: JSON.stringify(body),
    }),
  );
}

export async function apiCalcMuestraHistoricoDetalle(estudioId: string): Promise<CalcMuestraHistoricoDetalle> {
  const response = await pedir<{ ok: true; estudio: unknown }>(
    `/api/calc-muestra/historico/estudios/${encodeURIComponent(estudioId)}`,
    { headers: headers() },
  );
  const detalle = normalizeCalcMuestraHistoricoDetalle(response.estudio);
  if (!detalle) throw new Error("El motor devolvió la lectura de un estudio anterior que no se pudo leer.");
  return detalle;
}

export async function apiCalcMuestraHistoricoQuitar(estudioId: string): Promise<CalcMuestraHistoricoMutacion> {
  return leerMutacion(
    await pedir<{ ok: true; historico: unknown; state: unknown }>(
      `/api/calc-muestra/historico/estudios/${encodeURIComponent(estudioId)}`,
      { method: "DELETE", headers: headers() },
    ),
  );
}

export async function apiCalcMuestraHistoricoReferencia(estudioId: string): Promise<CalcMuestraHistoricoMutacion> {
  return leerMutacion(
    await pedir<{ ok: true; historico: unknown; state: unknown }>("/api/calc-muestra/historico/referencia", {
      method: "POST",
      headers: JSON_HEADERS(),
      body: JSON.stringify({ estudio_id: estudioId }),
    }),
  );
}

export async function apiCalcMuestraHistoricoEfectividad(
  modo: CalcMuestraHistoricoModo,
  eleccion: ReadonlyArray<{ facultad_clave: string; estudio_id: string }> = [],
): Promise<CalcMuestraHistoricoMutacion> {
  const body: Record<string, unknown> = { modo };
  if (modo === "por_facultad") body.eleccion_por_facultad = eleccion;
  return leerMutacion(
    await pedir<{ ok: true; historico: unknown; state: unknown }>("/api/calc-muestra/historico/efectividad", {
      method: "POST",
      headers: JSON_HEADERS(),
      body: JSON.stringify(body),
    }),
  );
}

/**
 * Equivalencias de facultad de un estudio (renombres, siglas, fusiones entre
 * años): `{facultad_origen, facultad_marco}`. Errores: 404 _NO_EXISTE, 400
 * _INPUT (la facultad del marco no existe; `details` trae las del marco) y 409
 * _REFERENCIA_EN_USO con motivo "elegido_por_facultad".
 */
export async function apiCalcMuestraHistoricoEquivalencias(
  estudioId: string,
  equivalencias: ReadonlyArray<{ facultad_origen: string; facultad_marco: string }>,
): Promise<CalcMuestraHistoricoMutacion> {
  return leerMutacion(
    await pedir<{ ok: true; historico: unknown; state: unknown }>("/api/calc-muestra/historico/equivalencias", {
      method: "POST",
      headers: JSON_HEADERS(),
      body: JSON.stringify({ estudio_id: estudioId, equivalencias }),
    }),
  );
}
