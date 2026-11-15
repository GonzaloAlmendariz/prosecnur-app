import { ApiError, apiFetch, handle, headers } from "./core";
import { normalizarEnvioMeta, type EnvioMeta } from "./materialTerritorial";

/**
 * Dimensiones de cuota declaradas por estudio (ADR 0147). Tipos, normalizadores y endpoints de
 * `POST /api/hojas-ruta/cuotas/dimensiones` (guardar o quitar la declaración de una fase) y
 * `GET /api/hojas-ruta/cuotas/zonas` (la vista previa con el lector canónico de R).
 *
 * Los normalizadores no lanzan: leen la forma nueva (`celda = {clave: codigo}`) y la heredada
 * (`sexo, rango_id, rango_edad, n`), aceptan el `"NA"` con que R serializa un tope abierto y el `[]` con
 * que serializa un objeto vacío.
 */

export const ESQUEMA_DIMENSIONES = "cuotas_dimensiones_v1";
export const ESQUEMA_CUOTAS_CANONICAS = "cuotas_canonicas_v1";

export type TipoDimension = "sexo" | "rango_edad" | "categorica";
export type RepartoDimension = "censo" | "igual" | "proporciones";
/** Partes por nivel: `{codigo: parte}`, con partes que suman 1. */
export type PartesPorNivel = Record<string, number>;

export type NivelCuota = { codigo: string; etiqueta: string; min?: number | null; max?: number | null };

export type DimensionCuota = {
  clave: string;
  etiqueta: string;
  tipo: TipoDimension;
  reparto: RepartoDimension;
  niveles: NivelCuota[];
  proporciones?: PartesPorNivel;
  /** Proporciones por zona (ubigeo), sede o ciudad. */
  proporciones_por?: Record<string, PartesPorNivel>;
  /** Sin `aplica_en`, la dimensión rige en todas las zonas. */
  aplica_en?: { ciudades?: string[]; zonas?: string[] };
};

export type CentroPoblado = { codigo: string; nombre: string };

export type AmbitoSede = {
  id: string;
  nombre: string;
  tipo: "zonas" | "area";
  /** Nivel fijo de las dimensiones que no van dentro de la ficha: `{clave: codigo}`. */
  estrato: Record<string, string>;
  zonas?: string[];
  fichas_por_zona?: Record<string, number>;
  centros_poblados?: CentroPoblado[];
  tope_por_punto?: number | null;
};

export type SedeCuota = { id: string; nombre: string; cuota_en: "sede" | "zona"; zonas: string[]; ambitos?: AmbitoSede[] };

export type FichasCuota = { meta_por_celda: number | null; dimensiones: string[]; encuestas?: number | null };

export type FiltroEdad = { min: number | null; max: number | null };

export type DeclaracionCuotas = {
  schema: typeof ESQUEMA_DIMENSIONES;
  dimensiones: DimensionCuota[];
  filtro_edad?: FiltroEdad;
  sedes?: SedeCuota[];
  fichas?: FichasCuota;
};

export type CaracterCuota = "meta" | "referencial";

export type CeldaCuota = Record<string, string>;
export type CuotaDeCelda = { celda: CeldaCuota; n: number };

export type UnidadCuota = {
  tipo: "zona" | "sede";
  id: string;
  nombre: string;
  n: number;
  zonas: string[];
  dimensiones: string[];
  cuotas: CuotaDeCelda[];
  sede: string | null;
};

export type FichaCuota = {
  ump: number;
  sede: string | null;
  zona_o_area: string;
  rango_encuestas: { desde: number; hasta: number };
  metas: CuotaDeCelda[];
  estrato: Record<string, string>;
  area_asignada: string[];
  tope_por_punto: number | null;
};

export type AvisoCuota = { codigo: string; mensaje: string; unidad: string | null };

export type ZonaCuota = { id: string; ubigeo: string; nombre: string; n: number; sede: string | null; dimensiones: string[]; cuotas: CuotaDeCelda[] };

export type VistaCuotas = {
  schema: string;
  /** El estudio declaró sus dimensiones; si no, es la forma heredada sexo × rango de edad. */
  declarado: boolean;
  fase: string | null;
  dimensiones: DimensionCuota[];
  filtro_edad: FiltroEdad | null;
  zonas: ZonaCuota[];
  sedes: SedeCuota[];
  fichas: FichaCuota[];
  unidades: UnidadCuota[];
  avisos: AvisoCuota[];
  huella: string;
  envio_meta: EnvioMeta | null;
};

// ---------------------------------------------------------------------------------------------------------
// Lectores defensivos
// ---------------------------------------------------------------------------------------------------------

type Objeto = Record<string, unknown>;
const esObjeto = (x: unknown): x is Objeto => x != null && typeof x === "object" && !Array.isArray(x);
const objeto = (x: unknown): Objeto => (esObjeto(x) ? x : {});
const lista = (x: unknown): unknown[] => (Array.isArray(x) ? x : x == null ? [] : [x]);
/** R serializa un escalar de longitud 1 sin arreglo: `["a"]`, `"a"` y `null` se leen como lista. */
const texto = (x: unknown): string => {
  const v = Array.isArray(x) ? x[0] : x;
  return v == null ? "" : String(v).trim();
};
const textos = (x: unknown): string[] => lista(x).map(texto).filter(Boolean);
/** Número finito o null; el "NA" de R y la cadena vacía son null. */
export const numeroONulo = (x: unknown): number | null => {
  const v = Array.isArray(x) ? x[0] : x;
  if (v == null || v === "" || v === "NA") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const entero = (x: unknown): number => Math.round(numeroONulo(x) ?? 0);
/** Un código de nivel o una clave: sin espacios ni mayúsculas (ADR 0147 §9), como `.hrdc_codigo` en R. */
export const codigoDe = (x: unknown): string => texto(x).toLowerCase().replace(/\s+/g, "_");

const TIPOS: readonly TipoDimension[] = ["sexo", "rango_edad", "categorica"];
const REPARTOS: readonly RepartoDimension[] = ["censo", "igual", "proporciones"];

function partes(x: unknown): PartesPorNivel {
  const out: PartesPorNivel = {};
  for (const [k, v] of Object.entries(objeto(x))) {
    const n = numeroONulo(v);
    if (n != null) out[codigoDe(k)] = n;
  }
  return out;
}

function mapaTexto(x: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(objeto(x))) if (texto(v)) out[codigoDe(k)] = codigoDe(v);
  return out;
}

const SEXO_NIVELES: readonly NivelCuota[] = [{ codigo: "hombre", etiqueta: "Hombre" }, { codigo: "mujer", etiqueta: "Mujer" }];

function nivel(x: unknown, tipo: TipoDimension): NivelCuota {
  const o = objeto(x);
  const codigo = codigoDe(o.codigo ?? o.id);
  const etiqueta = texto(o.etiqueta ?? o.label);
  if (tipo !== "rango_edad") return { codigo, etiqueta };
  const min = numeroONulo(o.min);
  const max = numeroONulo(o.max);
  const rotulo = etiqueta || (min == null ? "" : max == null ? `${min} a más` : `${min} a ${max}`);
  return { codigo, etiqueta: rotulo, min, max };
}

function dimension(x: unknown): DimensionCuota {
  const o = objeto(x);
  const tipoTexto = texto(o.tipo).toLowerCase();
  const tipo: TipoDimension = (TIPOS as readonly string[]).includes(tipoTexto) ? (tipoTexto as TipoDimension) : "categorica";
  const repartoTexto = texto(o.reparto).toLowerCase();
  const reparto: RepartoDimension = (REPARTOS as readonly string[]).includes(repartoTexto)
    ? (repartoTexto as RepartoDimension)
    : tipo === "categorica" ? "igual" : "censo";
  const etiqueta = texto(o.etiqueta) || (tipo === "sexo" ? "Sexo" : tipo === "rango_edad" ? "Edad" : "");
  const niveles = tipo === "sexo" ? SEXO_NIVELES.map((n) => ({ ...n })) : lista(o.niveles).filter(esObjeto).map((n) => nivel(n, tipo));
  const d: DimensionCuota = { clave: codigoDe(o.clave), etiqueta, tipo, reparto, niveles };
  const p = partes(o.proporciones);
  if (Object.keys(p).length) d.proporciones = p;
  const pp: Record<string, PartesPorNivel> = {};
  for (const [k, v] of Object.entries(objeto(o.proporciones_por))) {
    const pv = partes(v);
    if (Object.keys(pv).length && k.trim()) pp[k.trim()] = pv;
  }
  if (Object.keys(pp).length) d.proporciones_por = pp;
  const ap = objeto(o.aplica_en);
  const ciudades = textos(ap.ciudades).map(codigoDe);
  const zonas = textos(ap.zonas);
  if (ciudades.length || zonas.length) d.aplica_en = { ...(ciudades.length ? { ciudades } : {}), ...(zonas.length ? { zonas } : {}) };
  return d;
}

function ambito(x: unknown): AmbitoSede {
  const o = objeto(x);
  const tipo = texto(o.tipo).toLowerCase() === "area" ? "area" : "zonas";
  const a: AmbitoSede = { id: codigoDe(o.id), nombre: texto(o.nombre), tipo, estrato: mapaTexto(o.estrato) };
  if (tipo === "area") {
    a.centros_poblados = lista(o.centros_poblados).filter(esObjeto).map((cp) => ({ codigo: texto(cp.codigo ?? cp.id), nombre: texto(cp.nombre) }));
    a.tope_por_punto = numeroONulo(o.tope_por_punto);
  } else {
    const zonas = textos(o.zonas);
    if (zonas.length) a.zonas = zonas;
    const fpz: Record<string, number> = {};
    for (const [k, v] of Object.entries(objeto(o.fichas_por_zona))) {
      const n = numeroONulo(v);
      if (n != null) fpz[k.trim()] = Math.round(n);
    }
    if (Object.keys(fpz).length) a.fichas_por_zona = fpz;
  }
  return a;
}

function sede(x: unknown): SedeCuota {
  const o = objeto(x);
  const s: SedeCuota = { id: codigoDe(o.id), nombre: texto(o.nombre), cuota_en: texto(o.cuota_en).toLowerCase() === "sede" ? "sede" : "zona", zonas: textos(o.zonas) };
  const ambitos = lista(o.ambitos).filter(esObjeto).map(ambito);
  if (ambitos.length) s.ambitos = ambitos;
  return s;
}

function fichas(x: unknown): FichasCuota | undefined {
  if (!esObjeto(x) || !Object.keys(x).length) return undefined;
  const f: FichasCuota = { meta_por_celda: numeroONulo(x.meta_por_celda), dimensiones: textos(x.dimensiones).map(codigoDe) };
  const enc = numeroONulo(x.encuestas);
  if (enc != null) f.encuestas = enc;
  return f;
}

function filtroEdad(x: unknown): FiltroEdad | undefined {
  if (!esObjeto(x)) return undefined;
  const min = numeroONulo(x.min);
  const max = numeroONulo(x.max);
  return min == null && max == null ? undefined : { min, max };
}

/** Una dimensión del catálogo (forma de Hojas, de Material o de Monitoreo); la usan los lectores de esos módulos. */
export const normalizarDimensionCuota = (x: unknown): DimensionCuota => dimension(x);

/** El filtro de edad del estudio, o `null` si no se declaró. */
export const normalizarFiltroEdad = (x: unknown): FiltroEdad | null => filtroEdad(x) ?? null;

/**
 * `config.dimensiones_cuota` (ADR 0147 §1). `null` si no se declaró ninguna dimensión: el estudio sigue con la
 * forma heredada sexo × rango de edad. No descarta nada de lo declarado (la validación es otra función).
 */
export function normalizarDeclaracionCuotas(raw: unknown): DeclaracionCuotas | null {
  if (!esObjeto(raw)) return null;
  const dims = lista(raw.dimensiones).filter(esObjeto).map(dimension);
  if (!dims.length) return null;
  const out: DeclaracionCuotas = { schema: ESQUEMA_DIMENSIONES, dimensiones: dims };
  const fe = filtroEdad(raw.filtro_edad);
  if (fe) out.filtro_edad = fe;
  const sedes = lista(raw.sedes).filter(esObjeto).map(sede);
  if (sedes.length) out.sedes = sedes;
  const f = fichas(raw.fichas);
  if (f) out.fichas = f;
  return out;
}

/** Celda heredada `{sexo, rango_id}` → `{sexo, edad}`; "Total" quita el sexo (como `.hrcc_celda_heredada`). */
function celdaHeredada(o: Objeto): CeldaCuota {
  const sexo = texto(o.sexo).toLowerCase();
  const edad = texto(o.rango_id);
  const c: CeldaCuota = {};
  if (sexo && sexo !== "total") c.sexo = sexo;
  if (edad) c.edad = edad;
  return c;
}

/** Una cuota en la forma nueva (`{celda, n}`) o en la heredada (`{sexo, rango_id, rango_edad, n}`). */
export function normalizarCuotaDeCelda(x: unknown): CuotaDeCelda {
  const o = objeto(x);
  const celda: CeldaCuota = {};
  if (esObjeto(o.celda)) {
    for (const [k, v] of Object.entries(o.celda)) if (texto(v)) celda[k] = texto(v);
    return { celda, n: entero(o.n) };
  }
  return { celda: celdaHeredada(o), n: entero(o.n ?? o.cuota) };
}

const cuotas = (x: unknown): CuotaDeCelda[] => lista(x).filter(esObjeto).map(normalizarCuotaDeCelda);

function zona(x: unknown): ZonaCuota {
  const o = objeto(x);
  const cs = cuotas(o.cuotas);
  const dims = textos(o.dimensiones);
  return {
    id: texto(o.id_zona ?? o.ubigeo),
    ubigeo: texto(o.ubigeo ?? o.id_zona),
    nombre: texto(o.nombre),
    n: entero(o.n),
    sede: texto(o.sede) || null,
    dimensiones: dims.length ? dims : [...new Set(cs.flatMap((q) => Object.keys(q.celda)))],
    cuotas: cs,
  };
}

function unidad(x: unknown): UnidadCuota {
  const o = objeto(x);
  const cs = cuotas(o.cuotas);
  const dims = textos(o.dimensiones);
  return {
    tipo: texto(o.tipo) === "sede" ? "sede" : "zona",
    id: texto(o.id),
    nombre: texto(o.nombre),
    n: entero(o.n),
    zonas: textos(o.zonas),
    dimensiones: dims.length ? dims : [...new Set(cs.flatMap((q) => Object.keys(q.celda)))],
    cuotas: cs,
    sede: texto(o.sede) || null,
  };
}

function ficha(x: unknown): FichaCuota {
  const o = objeto(x);
  const r = objeto(o.rango_encuestas);
  return {
    ump: entero(o.ump),
    sede: texto(o.sede) || null,
    zona_o_area: texto(o.zona_o_area),
    rango_encuestas: { desde: entero(r.desde), hasta: entero(r.hasta) },
    metas: cuotas(o.metas),
    estrato: mapaTexto(o.estrato),
    area_asignada: textos(o.area_asignada),
    tope_por_punto: numeroONulo(o.tope_por_punto),
  };
}

/** Un aviso del lector canónico (`{code, message, unidad}`); `null` si no trae mensaje. */
export const normalizarAvisoCuota = (x: unknown): AvisoCuota | null => aviso(x);

function aviso(x: unknown): AvisoCuota | null {
  const o = objeto(x);
  const mensaje = texto(o.message ?? o.mensaje);
  if (!mensaje) return null;
  return { codigo: texto(o.code ?? o.codigo), mensaje, unidad: texto(o.unidad) || null };
}

/** El catálogo heredado sexo × edad, sintetizado de las celdas cuando la respuesta no lo trae. */
function catalogoDeCeldas(us: readonly { cuotas: CuotaDeCelda[] }[]): DimensionCuota[] {
  const celdas = us.flatMap((u) => u.cuotas.map((q) => q.celda));
  const dims: DimensionCuota[] = [];
  if (celdas.some((c) => c.sexo)) dims.push({ clave: "sexo", etiqueta: "Sexo", tipo: "sexo", reparto: "censo", niveles: SEXO_NIVELES.map((n) => ({ ...n })) });
  const edades = [...new Set(celdas.map((c) => c.edad).filter((e): e is string => Boolean(e)))];
  if (edades.length) dims.push({ clave: "edad", etiqueta: "Edad", tipo: "rango_edad", reparto: "censo", niveles: edades.map((e) => ({ codigo: e, etiqueta: e, min: null, max: null })) });
  return dims;
}

/**
 * La vista previa canónica (`GET /api/hojas-ruta/cuotas/zonas`). Tolera una respuesta sin `unidades` (las arma
 * desde las zonas), cuotas en la forma heredada y un catálogo ausente (lo sintetiza de las celdas).
 */
export function normalizarVistaCuotas(raw: unknown): VistaCuotas {
  const o = objeto(raw);
  const zonas = lista(o.zonas).filter(esObjeto).map(zona);
  const unidadesRaw = lista(o.unidades).filter(esObjeto).map(unidad);
  const unidades = unidadesRaw.length
    ? unidadesRaw
    : zonas.map((z): UnidadCuota => ({ tipo: "zona", id: z.id, nombre: z.nombre, n: z.n, zonas: [z.ubigeo], dimensiones: z.dimensiones, cuotas: z.cuotas, sede: z.sede }));
  const dimsRaw = lista(o.dimensiones).filter(esObjeto).map(dimension);
  return {
    schema: texto(o.schema) || ESQUEMA_CUOTAS_CANONICAS,
    declarado: o.declarado === true || texto(o.declarado).toLowerCase() === "true",
    fase: texto(o.fase) || null,
    dimensiones: dimsRaw.length ? dimsRaw : catalogoDeCeldas(unidades),
    filtro_edad: filtroEdad(o.filtro_edad) ?? null,
    zonas,
    sedes: lista(o.sedes).filter(esObjeto).map(sede),
    fichas: lista(o.fichas).filter(esObjeto).map(ficha),
    unidades,
    avisos: lista(o.avisos).map(aviso).filter((a): a is AvisoCuota => a != null),
    huella: texto(o.sample_fingerprint),
    envio_meta: normalizarEnvioMeta(o.envio_meta),
  };
}

// ---------------------------------------------------------------------------------------------------------
// Endpoints
// ---------------------------------------------------------------------------------------------------------

export type RespuestaDimensiones = {
  fase: string;
  dimensiones_cuota: DeclaracionCuotas | null;
  caracter_cuotas: Record<string, CaracterCuota>;
  envio_meta: EnvioMeta | null;
};

function caracter(x: unknown): Record<string, CaracterCuota> {
  const out: Record<string, CaracterCuota> = {};
  for (const [k, v] of Object.entries(objeto(x))) {
    const t = texto(v);
    if (t === "meta" || t === "referencial") out[k] = t;
  }
  return out;
}

/** Guarda (o quita, con `null`) la declaración de dimensiones de una fase. Valida en el servidor (422 con su causa). */
export async function apiCuotasDimensionesGuardar(cuerpo: { fase?: string; dimensiones_cuota: DeclaracionCuotas | null; caracter_cuotas?: Record<string, CaracterCuota> }): Promise<RespuestaDimensiones> {
  const r = await handle<Objeto>(await apiFetch("/api/hojas-ruta/cuotas/dimensiones", {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpo),
  }));
  return {
    fase: texto(r.fase),
    dimensiones_cuota: normalizarDeclaracionCuotas(r.dimensiones_cuota),
    caracter_cuotas: caracter(r.caracter_cuotas),
    envio_meta: normalizarEnvioMeta(r.envio_meta),
  };
}

/** Lo que hoy saldría en el envío por cuotas de la fase, leído con el lector canónico de R. */
export async function apiCuotasZonas(fase?: string): Promise<VistaCuotas> {
  const qs = fase ? `?fase=${encodeURIComponent(fase)}` : "";
  return normalizarVistaCuotas(await handle<unknown>(await apiFetch(`/api/hojas-ruta/cuotas/zonas${qs}`, { headers: headers() })));
}

/** La causa legible de un error de estos endpoints, sin el código del motor al final. */
export function causaDelError(err: unknown, porDefecto: string): string {
  if (err instanceof ApiError) return err.message.replace(new RegExp(`\\s·\\s${err.code}$`), "").trim() || porDefecto;
  if (err instanceof Error) return err.message.replace(/\s·\sE_[A-Z0-9_]+$/, "").trim() || porDefecto;
  return porDefecto;
}
