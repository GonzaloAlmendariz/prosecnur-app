// materialTerritorial.ts — la campaña territorial de Material de campo (ADR 0118).
//
// Contrato `ump_territorial_v1` (ADR 0108 §1), bajo /api/recopiladores/:
//   GET campaigns/territorial/unidades?id=territorial.principal
//       las UMP titulares y de reemplazo de la FOTO que Hojas de ruta envió en
//       la fase de la campaña, con su huella y `stale` si la muestra viva ya no
//       la tiene. 409 `E_COLLECTION_TERRITORIAL_SIN_FUENTE` si la foto no está.
//
// Un envío por cuotas (`kind = "cuotas"`, ADR 0125 §2) no trae UMP sino ZONAS con su N y su cuota por celda
// (sexo × rango de edad): llegan en `zonas` y `units` queda vacío, así lo que lee UMP no confunde una zona con
// una manzana. Con dimensiones declaradas (ADR 0147) la celda es la del catálogo (`celda = {clave: codigo}`, con
// su `rotulo`), la unidad de cuota puede ser la sede y, si el envío trae fichas, lo que se asigna es la ficha:
// las fichas llegan en `fichas` y las unidades de cuota en `unidades_cuota`.
//
// Y, para «Nueva campaña», qué fases tienen un envío: `runs[fase].envio_meta`
// de `GET /api/hojas-ruta/state` (sin la foto).
//
// Normalización defensiva: R serializa un vector de largo uno como escalar, un
// NA como `null` y una lista vacía como `{}`. Una unidad sin `unit_id` o con un
// rol que esta versión no conoce se descarta, no se inventa.

import { ApiError, apiFetch, handle, headers } from "./core";
import { lecturaCompartida } from "./lecturaCompartida";
import { normalizarAvisoCuota, normalizarDimensionCuota, normalizarFiltroEdad, type DimensionCuota, type FiltroEdad } from "./cuotasDimensiones";
import { camposDeEntregable, type CamposDeEntregable } from "./jobs";

export const FASES_TERRITORIALES = ["pilot", "field"] as const;
export type FaseTerritorial = (typeof FASES_TERRITORIALES)[number];

export type RolDeUmp = "titular" | "reemplazo";

export type UnidadTerritorial = {
  unit_id: string;
  label: string;
  role: RolDeUmp;
  /** La titular a la que reemplaza; `null` en una titular. */
  titular_id: string | null;
  distrito: string;
  ubigeo: string;
  zona: string;
  manzana: string;
  rango_inicio: number | null;
  rango_fin: number | null;
  viviendas: number | null;
  /** Se revisó y se decidió conservarla: por qué avisaba, la nota y cuándo. Sin constancia, `null` o ausente. */
  conservada?: ManzanaConservada | null;
};

export type ManzanaConservada = { motivo: string; nota: string; en: string };

export type TipoDeEnvio = "ump" | "cuotas";

/**
 * Una cuota de la unidad. `celda` y `rotulo` vienen del lector canónico (ADR 0147 §7); `sexo`, `rango_id` y
 * `rango_edad` sólo en un envío heredado (en uno declarado quedan vacíos).
 */
export type CuotaDeCelda = { sexo: string; rango_id: string; rango_edad: string; n: number; celda: Record<string, string>; rotulo: string };

export type ZonaDeCuotas = {
  id_zona: string;
  nombre: string;
  ubigeo: string;
  /** "sede" cuando la cuota va en la sede y no en sus zonas (ADR 0147 §5). */
  tipo_unidad: "zona" | "sede";
  sede: string | null;
  /** Entrevistas de la zona: la suma de sus cuotas. */
  n: number;
  cuotas: CuotaDeCelda[];
  /** Las dimensiones que rigen la unidad, del catálogo; vacío en un envío heredado sin catálogo. */
  dimensiones: DimensionCuota[];
};

export type CentroAsignado = { codigo: string; nombre: string };

/** Una ficha del envío (ADR 0147 §6): metas fijas por celda, su estrato y, en un área, sus centros poblados. */
export type FichaDeCuotas = {
  unit_id: string;
  ump: number;
  label: string;
  n: number;
  rango_inicio: number | null;
  rango_fin: number | null;
  sede: string | null;
  zona_o_area: string;
  zona_o_area_nombre: string;
  estrato_rotulo: string;
  area_asignada: CentroAsignado[];
  tope_por_punto: number | null;
  cuotas: CuotaDeCelda[];
};

export type AvisoDelEnvio = { codigo: string; mensaje: string };

/** Dónde queda un centro poblado según el Censo 2017 (capa CPV2017_CENTROS_POBLADOS del INEI). */
export type UbicacionCensal = {
  ubigeo: string;
  departamento: string;
  provincia: string;
  distrito: string;
  /** Nombre en el censo (en mayúsculas); puede diferir del que escribió el estudio. */
  nombre: string;
  area: "urbana" | "rural" | "";
  lat: number;
  lon: number;
};

/**
 * Un centro poblado del área de una sede (ADR 0147 §5): la lista cerrada que declara Hojas de ruta, con las fichas
 * que lo llevan y su ubicación del censo cuando el código es el IDCCPP de 10 dígitos.
 */
export type CentroPobladoDeCampana = {
  codigo: string;
  nombre: string;
  sede: string;
  sede_nombre: string;
  area_id: string;
  area_nombre: string;
  estrato_rotulo: string;
  tope_por_punto: number | null;
  fichas: string[];
  encuestas_fichas: number;
  censo: UbicacionCensal | null;
  /** Sin ubicación: el código es propio del estudio o no figura en la capa del censo. */
  sin_censo: "codigo_propio" | "no_figura" | null;
};

export type UnidadesTerritoriales = {
  campaign_id: string;
  kind: TipoDeEnvio;
  /** Sólo en cuotas: lo que se asigna cuando no hay fichas (zonas o sedes); en UMP, vacío. */
  zonas: ZonaDeCuotas[];
  /** Las unidades de cuota (zona o sede) con su cuota por celda; sin fichas, las mismas `zonas`. */
  unidades_cuota: ZonaDeCuotas[];
  /** Las fichas del envío: con fichas, la asignación es encuestador ↔ ficha. */
  fichas: FichaDeCuotas[];
  /** El estudio declaró sus dimensiones (ADR 0147); si no, es la forma heredada sexo × rango de edad. */
  declarado: boolean;
  dimensiones: DimensionCuota[];
  filtro_edad: FiltroEdad | null;
  avisos: AvisoDelEnvio[];
  /** Sólo en cuotas con áreas de centros poblados; vacío en los demás envíos. */
  centros_poblados: CentroPobladoDeCampana[];
  /** La muestra rural guardada en Hojas de ruta, por distrito (ADR 0158); vacía si no hay. */
  muestra_rural: DistritoRuralDeCampana[];
  n_zonas: number;
  n_entrevistas: number;
  fase: FaseTerritorial;
  units: UnidadTerritorial[];
  n_titulares: number;
  n_reemplazos: number;
  /** ISO del envío; `null` si no vino. */
  enviado_at: string | null;
  sample_fingerprint: string;
  /** La muestra viva de la fase ya no es la que se envió. */
  stale: boolean;
};

export type EnvioMeta = {
  kind: TipoDeEnvio;
  n_zonas: number;
  n_entrevistas: number;
  enviado_at: string | null;
  /** Cuándo se sorteó la muestra enviada (ISO UTC); null si se envió antes de sellar fechas. */
  sorteado_en: string | null;
  sample_fingerprint: string;
  n_titulares: number;
  n_reemplazos: number;
  desactualizado: boolean;
};

export type EnviosPorFase = Record<FaseTerritorial, EnvioMeta | null>;

// ---- normalización ------------------------------------------------------------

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

function textoONulo(valor: unknown): string | null {
  return texto(valor) || null;
}

function enteroONulo(valor: unknown): number | null {
  const v = escalar(valor);
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : Number.NaN;
  return Number.isFinite(n) ? Math.trunc(n) : null;
}

function entero(valor: unknown): number {
  return Math.max(0, enteroONulo(valor) ?? 0);
}

function logico(valor: unknown): boolean {
  const v = escalar(valor);
  return v === true || v === "true" || v === 1;
}

function lista(valor: unknown): unknown[] {
  if (Array.isArray(valor)) return valor;
  return esRegistro(valor) && Object.keys(valor).length ? [valor] : [];
}

export function esFaseTerritorial(valor: unknown): valor is FaseTerritorial {
  return typeof valor === "string" && (FASES_TERRITORIALES as readonly string[]).includes(valor);
}

export function normalizarUnidadTerritorial(valor: unknown): UnidadTerritorial | null {
  if (!esRegistro(valor)) return null;
  const unit_id = texto(valor.unit_id);
  const role = texto(valor.role);
  if (!unit_id || (role !== "titular" && role !== "reemplazo")) return null;
  return {
    unit_id,
    label: texto(valor.label) || unit_id,
    role,
    titular_id: role === "reemplazo" ? textoONulo(valor.titular_id) : null,
    distrito: texto(valor.distrito),
    ubigeo: texto(valor.ubigeo),
    zona: texto(valor.zona),
    manzana: texto(valor.manzana),
    rango_inicio: enteroONulo(valor.rango_inicio),
    rango_fin: enteroONulo(valor.rango_fin),
    viviendas: enteroONulo(valor.viviendas),
    conservada: esRegistro(valor.conservada) && texto(valor.conservada.nota)
      ? { motivo: texto(valor.conservada.motivo), nota: texto(valor.conservada.nota), en: texto(valor.conservada.en) }
      : null,
  };
}

function tipoDeEnvio(valor: unknown): TipoDeEnvio {
  return texto(valor) === "cuotas" ? "cuotas" : "ump";
}

function celdaDe(valor: unknown): Record<string, string> {
  const out: Record<string, string> = {};
  if (!esRegistro(valor)) return out;
  for (const [k, v] of Object.entries(valor)) {
    const t = texto(v);
    if (t) out[k] = t;
  }
  return out;
}

/** Una cuota declarada (`{celda, rotulo, n}`) o heredada (`{sexo, rango_id, rango_edad, n}`); `null` si no es ninguna. */
function cuotaDeCelda(crudo: unknown): CuotaDeCelda | null {
  if (!esRegistro(crudo)) return null;
  const sexo = texto(crudo.sexo);
  const celda = celdaDe(crudo.celda);
  if (!sexo && !Object.keys(celda).length) return null;
  const rango_edad = texto(crudo.rango_edad);
  return {
    sexo,
    rango_id: texto(crudo.rango_id),
    rango_edad,
    n: entero(crudo.n),
    celda,
    rotulo: texto(crudo.rotulo) || [sexo, rango_edad].filter(Boolean).join(", "),
  };
}

const cuotasDe = (valor: unknown): CuotaDeCelda[] => lista(valor).map(cuotaDeCelda).filter((c): c is CuotaDeCelda => c != null);

export function normalizarZonaDeCuotas(valor: unknown): ZonaDeCuotas | null {
  if (!esRegistro(valor)) return null;
  const id_zona = texto(valor.unit_id) || texto(valor.id_zona);
  if (!id_zona) return null;
  const cuotas = cuotasDe(valor.cuotas);
  const suma = cuotas.reduce((acc, c) => acc + c.n, 0);
  const sede = texto(valor.tipo_unidad) === "sede" || texto(valor.unit_type) === "territorial_sede";
  return {
    id_zona,
    nombre: texto(valor.label) || texto(valor.nombre) || texto(valor.distrito) || id_zona,
    ubigeo: sede ? "" : texto(valor.ubigeo) || id_zona,
    tipo_unidad: sede ? "sede" : "zona",
    sede: textoONulo(valor.sede),
    n: enteroONulo(valor.n) ?? suma,
    cuotas,
    dimensiones: lista(valor.dimensiones).map(normalizarDimensionCuota).filter((d) => d.clave),
  };
}

/** Una ficha (`role = "ficha"`, `unit_id = "F001"`); `null` si no trae su identificador. */
export function normalizarFichaDeCuotas(valor: unknown): FichaDeCuotas | null {
  if (!esRegistro(valor)) return null;
  const unit_id = texto(valor.unit_id);
  if (!unit_id) return null;
  const cuotas = cuotasDe(valor.cuotas);
  const ump = enteroONulo(valor.ump) ?? 0;
  const area: CentroAsignado[] = [];
  for (const crudo of lista(valor.area_asignada)) {
    if (esRegistro(crudo)) {
      const codigo = texto(crudo.codigo);
      if (codigo) area.push({ codigo, nombre: texto(crudo.nombre) || codigo });
    } else if (texto(crudo)) area.push({ codigo: texto(crudo), nombre: texto(crudo) });
  }
  const zona = texto(valor.zona_o_area);
  return {
    unit_id,
    ump,
    label: texto(valor.label) || unit_id,
    n: enteroONulo(valor.n) ?? cuotas.reduce((acc, c) => acc + c.n, 0),
    rango_inicio: enteroONulo(valor.rango_inicio),
    rango_fin: enteroONulo(valor.rango_fin),
    sede: textoONulo(valor.sede),
    zona_o_area: zona,
    zona_o_area_nombre: texto(valor.zona_o_area_nombre) || zona,
    estrato_rotulo: texto(valor.estrato_rotulo),
    area_asignada: area,
    tope_por_punto: enteroONulo(valor.tope_por_punto),
    cuotas,
  };
}

function numeroONulo(valor: unknown): number | null {
  const v = escalar(valor);
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function numeroDeTexto(valor: unknown): number | null {
  const t = texto(valor);
  const n = t ? Number(t) : Number.NaN;
  return Number.isFinite(n) ? n : null;
}

function normalizarUbicacionCensal(valor: unknown): UbicacionCensal | null {
  if (!esRegistro(valor)) return null;
  // El motor manda las coordenadas también como texto con 6 decimales: el número viaja redondeado a 4.
  const lat = numeroDeTexto(valor.lat_txt) ?? numeroONulo(valor.lat);
  const lon = numeroDeTexto(valor.lon_txt) ?? numeroONulo(valor.lon);
  const ubigeo = texto(valor.ubigeo);
  // Sin coordenadas no hay ubicación: no se dibuja nada en (0, 0).
  if (lat == null || lon == null || !/^\d{6}$/.test(ubigeo)) return null;
  const area = texto(valor.area);
  return {
    ubigeo,
    departamento: texto(valor.departamento),
    provincia: texto(valor.provincia),
    distrito: texto(valor.distrito),
    nombre: texto(valor.nombre),
    area: area === "urbana" || area === "rural" ? area : "",
    lat,
    lon,
  };
}

/** Un centro poblado de la campaña; `null` si no trae código. */
/** Un centro elegido de la muestra rural, como lo lee Material (ADR 0158 §8). */
export type CentroRuralDeCampana = {
  upm: string;
  nombres: string[];
  encuestas: number;
  cierto: boolean;
  reemplazo: string | null;
  reemplazoNombres: string[];
  /** Coordenadas con 6 decimales (la API redondea los números a 4). */
  lat: number | null;
  lon: number | null;
};

export type DistritoRuralDeCampana = { ubigeo: string; distrito: string; provincia: string; departamento: string; encuestas: number; k: number; centros: CentroRuralDeCampana[] };

const numeroDeTexto6 = (v: unknown): number | null => {
  const t = texto(v);
  const n = t ? Number(t) : NaN;
  return Number.isFinite(n) ? n : null;
};

export function normalizarDistritoRural(valor: unknown): DistritoRuralDeCampana | null {
  if (!valor || typeof valor !== "object") return null;
  const o = valor as Record<string, unknown>;
  const ubigeo = texto(o.ubigeo);
  if (!/^\d{6}$/.test(ubigeo)) return null;
  const centros = lista(o.centros).flatMap((c): CentroRuralDeCampana[] => {
    if (!c || typeof c !== "object") return [];
    const x = c as Record<string, unknown>;
    const upm = texto(x.upm);
    if (!/^\d{10}$/.test(upm)) return [];
    return [{
      upm,
      nombres: lista(x.nombres).map(texto).filter(Boolean),
      encuestas: enteroONulo(x.encuestas) ?? 0,
      cierto: logico(x.cierto),
      reemplazo: textoONulo(x.reemplazo),
      reemplazoNombres: lista(x.reemplazo_nombres).map(texto).filter(Boolean),
      lat: numeroDeTexto6(x.lat_txt),
      lon: numeroDeTexto6(x.lon_txt),
    }];
  });
  return { ubigeo, distrito: texto(o.distrito), provincia: texto(o.provincia), departamento: texto(o.departamento), encuestas: enteroONulo(o.encuestas) ?? 0, k: enteroONulo(o.k) ?? 8, centros };
}

export function normalizarCentroPobladoDeCampana(valor: unknown): CentroPobladoDeCampana | null {
  if (!esRegistro(valor)) return null;
  const codigo = texto(valor.codigo);
  if (!codigo) return null;
  const censo = normalizarUbicacionCensal(valor.censo);
  const sin = texto(valor.sin_censo);
  return {
    codigo,
    nombre: texto(valor.nombre) || codigo,
    sede: texto(valor.sede),
    sede_nombre: texto(valor.sede_nombre) || texto(valor.sede),
    area_id: texto(valor.area_id),
    area_nombre: texto(valor.area_nombre) || texto(valor.area_id),
    estrato_rotulo: texto(valor.estrato_rotulo),
    tope_por_punto: enteroONulo(valor.tope_por_punto),
    fichas: lista(valor.fichas).map(texto).filter(Boolean),
    encuestas_fichas: entero(valor.encuestas_fichas),
    censo,
    sin_censo: censo ? null : sin === "codigo_propio" ? "codigo_propio" : "no_figura",
  };
}

export function normalizarUnidadesTerritoriales(valor: unknown): UnidadesTerritoriales {
  if (!esRegistro(valor)) throw new Error("El backend devolvió unidades territoriales inválidas.");
  const kind = tipoDeEnvio(valor.kind);
  const vistas = new Set<string>();
  const units: UnidadTerritorial[] = [];
  const zonas: ZonaDeCuotas[] = [];
  const fichas: FichaDeCuotas[] = [];
  for (const crudo of lista(valor.units)) {
    if (kind === "cuotas" && esRegistro(crudo) && texto(crudo.role) === "ficha") {
      const f = normalizarFichaDeCuotas(crudo);
      if (!f || vistas.has(f.unit_id)) continue;
      vistas.add(f.unit_id);
      fichas.push(f);
      continue;
    }
    if (kind === "cuotas") {
      const z = normalizarZonaDeCuotas(crudo);
      if (!z || vistas.has(z.id_zona)) continue;
      vistas.add(z.id_zona);
      zonas.push(z);
      continue;
    }
    const u = normalizarUnidadTerritorial(crudo);
    // Una manzana no se repite: la segunda aparición es ruido del payload.
    if (!u || vistas.has(u.unit_id)) continue;
    vistas.add(u.unit_id);
    units.push(u);
  }
  const fase = texto(valor.fase);
  const titulares = units.filter((u) => u.role === "titular").length;
  const unidadesCuota = lista(valor.unidades_cuota).map(normalizarZonaDeCuotas).filter((z): z is ZonaDeCuotas => z != null);
  const dimensiones = lista(valor.dimensiones).map(normalizarDimensionCuota).filter((d) => d.clave);
  return {
    campaign_id: texto(valor.campaign_id),
    kind,
    zonas,
    unidades_cuota: unidadesCuota.length ? unidadesCuota : zonas,
    fichas,
    declarado: kind === "cuotas" && logico(valor.declarado),
    dimensiones: dimensiones.length ? dimensiones : [...new Map(zonas.flatMap((z) => z.dimensiones).map((d) => [d.clave, d])).values()],
    filtro_edad: normalizarFiltroEdad(valor.filtro_edad),
    avisos: lista(valor.avisos).map(normalizarAvisoCuota).filter((a): a is NonNullable<typeof a> => a != null).map((a) => ({ codigo: a.codigo, mensaje: a.mensaje })),
    centros_poblados: kind === "cuotas" ? lista(valor.centros_poblados).map(normalizarCentroPobladoDeCampana).filter((c): c is CentroPobladoDeCampana => c != null) : [],
    muestra_rural: lista(valor.muestra_rural).map(normalizarDistritoRural).filter((d): d is DistritoRuralDeCampana => d != null),
    n_zonas: enteroONulo(valor.n_zonas) ?? zonas.length,
    n_entrevistas: enteroONulo(valor.n_entrevistas) ?? zonas.reduce((acc, z) => acc + z.n, 0),
    fase: esFaseTerritorial(fase) ? fase : "field",
    units,
    n_titulares: enteroONulo(valor.n_titulares) ?? titulares,
    n_reemplazos: enteroONulo(valor.n_reemplazos) ?? units.length - titulares,
    enviado_at: textoONulo(valor.enviado_at),
    sample_fingerprint: texto(valor.sample_fingerprint),
    stale: logico(valor.stale),
  };
}

export function normalizarEnvioMeta(valor: unknown): EnvioMeta | null {
  if (!esRegistro(valor)) return null;
  const huella = texto(valor.sample_fingerprint);
  if (!huella) return null;
  return {
    kind: tipoDeEnvio(valor.kind),
    n_zonas: entero(valor.n_zonas),
    n_entrevistas: entero(valor.n_entrevistas),
    enviado_at: textoONulo(valor.enviado_at),
    sorteado_en: textoONulo(valor.sorteado_en),
    sample_fingerprint: huella,
    n_titulares: entero(valor.n_titulares),
    n_reemplazos: entero(valor.n_reemplazos),
    desactualizado: logico(valor.desactualizado),
  };
}

/** `runs[fase].envio_meta` del estado de Hojas de ruta; una fase sin envío queda en `null`. */
export function normalizarEnviosPorFase(estado: unknown): EnviosPorFase {
  const runs = esRegistro(estado) && esRegistro(estado.runs) ? estado.runs : {};
  const de = (fase: FaseTerritorial) => {
    const run = runs[fase];
    return esRegistro(run) ? normalizarEnvioMeta(run.envio_meta) : null;
  };
  return { pilot: de("pilot"), field: de("field") };
}

// ---- API ----------------------------------------------------------------------

export const CODIGO_SIN_FUENTE = "E_COLLECTION_TERRITORIAL_SIN_FUENTE";

export type LecturaDeUnidades =
  | { ok: true; datos: UnidadesTerritoriales }
  | { ok: false; sinFuente: true; mensaje: string };

/** Las UMP de la foto; sin foto (409) devuelve `sinFuente`, no una lista vacía. */
export async function apiMaterialTerritorialUnidades(campaignId: string): Promise<LecturaDeUnidades> {
  const qs = new URLSearchParams({ id: campaignId });
  try {
    const ruta = `/api/recopiladores/campaigns/territorial/unidades?${qs.toString()}`;
    const crudo = await lecturaCompartida(ruta, async () => handle<unknown>(await apiFetch(ruta, { headers: headers() })));
    return { ok: true, datos: normalizarUnidadesTerritoriales(crudo) };
  } catch (causa) {
    if (causa instanceof ApiError && causa.code === CODIGO_SIN_FUENTE) {
      return { ok: false, sinFuente: true, mensaje: causa.message.replace(/ · E_[A-Z_]+$/, "") };
    }
    throw causa;
  }
}

/** Qué fases de Hojas de ruta tienen una muestra enviada (para elegir la de la campaña). */
export async function apiMaterialTerritorialEnvios(): Promise<EnviosPorFase> {
  // El estado de Hojas de ruta tarda unos 3 s en el motor y cada sección de la territorial lo leía dos veces a la vez.
  return normalizarEnviosPorFase(await lecturaCompartida("hojas-ruta/state", async () => handle<unknown>(await apiFetch("/api/hojas-ruta/state", { headers: headers() }))));
}

// ---- asignación UMP → encuestador (decisión I3, «la de Monitoreo») ---------------
//
//   GET campaigns/territorial/asignacion?id=   lectura pura; sin envío, `sin_fuente`.
//   PUT campaigns/territorial/asignacion       {id, asignacion[{id_manzana, codigo}], expected_revision}
//
// El equipo es la lista de encuestadores de Monitoreo (sólo código y nombre); Material
// guarda qué código va a cada UMP. Un reemplazo hereda en lectura el de su titular.

export type IntegranteEquipo = { codigo: string; nombre: string };

/** En cuotas se asigna la zona (o la sede) o, si el envío trae fichas, la ficha (ADR 0147 §6). */
export type RolAsignado = RolDeUmp | "zona" | "ficha";

export type UmpAsignada = {
  id_manzana: string;
  label: string;
  role: RolAsignado;
  codigo: string;
  origen: "explicita" | "heredada";
  /** En cuotas, la parte de la cuota de esa persona cuando la unidad la trabajan dos o más; `null` si no se declaró. */
  parte: number | null;
  /** Clave del distrito o la zona que supervisa el de campo ("" si la unidad no trae con qué deducirlo). */
  ambito_supervision: string;
  supervisor_campo: string;
};

/** Supervisor de mesa (uno por campaña) y de campo por distrito o zona, con la clave del ámbito. */
export type SupervisoresTerritoriales = { mesa: string; campo: Record<string, string> };

/** Un distrito (UMP) o una zona, sede o área (cuotas) que tiene su supervisor de campo. */
export type AmbitoDeSupervision = { clave: string; rotulo: string; tipo: "distrito" | "zona" | "sede"; unidades: number; supervisor: string };

const ROLES_ASIGNADOS: readonly RolAsignado[] = ["titular", "reemplazo", "zona", "ficha"];

export type AsignacionTerritorial = {
  campaign_id: string;
  /** "DNI": la lista de Monitoreo identifica por DNI y no se expone (equipo vacío). */
  code_format: string;
  equipo: IntegranteEquipo[];
  asignacion: UmpAsignada[];
  revision: number;
  sin_fuente: boolean;
  /** La muestra viva cambió desde el envío: no se puede asignar. */
  stale: boolean;
  /** Lo guardado es de otra foto (se reenvió la muestra). */
  desactualizada: boolean;
  huerfanas: number;
  codigos_fuera_del_equipo: string[];
  descartadas: number;
  supervisores: SupervisoresTerritoriales;
  ambitos_supervision: AmbitoDeSupervision[];
  /** Claves guardadas con supervisor que ya no son de la muestra enviada. */
  supervisores_fuera_de_la_muestra: string[];
};

const TIPOS_DE_AMBITO: readonly AmbitoDeSupervision["tipo"][] = ["distrito", "zona", "sede"];

/** R manda `campo` como `{}` o `[]` cuando está vacío: las dos formas son un objeto vacío. */
export function normalizarSupervisores(valor: unknown): SupervisoresTerritoriales {
  const o = esRegistro(valor) ? valor : {};
  const campo: Record<string, string> = {};
  if (esRegistro(o.campo)) {
    for (const [clave, nombre] of Object.entries(o.campo)) {
      const v = texto(nombre);
      if (clave && v) campo[clave] = v;
    }
  }
  return { mesa: texto(o.mesa), campo };
}

export function normalizarAmbitosDeSupervision(valor: unknown): AmbitoDeSupervision[] {
  const out: AmbitoDeSupervision[] = [];
  for (const crudo of lista(valor)) {
    if (!esRegistro(crudo)) continue;
    const clave = texto(crudo.clave);
    if (!clave || out.some((a) => a.clave === clave)) continue;
    const tipo = texto(crudo.tipo) as AmbitoDeSupervision["tipo"];
    out.push({
      clave,
      rotulo: texto(crudo.rotulo) || clave,
      tipo: TIPOS_DE_AMBITO.includes(tipo) ? tipo : "distrito",
      unidades: entero(crudo.unidades),
      supervisor: texto(crudo.supervisor),
    });
  }
  return out;
}

export function normalizarAsignacionTerritorial(valor: unknown): AsignacionTerritorial {
  if (!esRegistro(valor)) throw new Error("El backend devolvió una asignación territorial inválida.");
  const equipo: IntegranteEquipo[] = [];
  for (const crudo of lista(valor.equipo)) {
    if (!esRegistro(crudo)) continue;
    const codigo = texto(crudo.codigo);
    if (codigo && !equipo.some((e) => e.codigo === codigo)) equipo.push({ codigo, nombre: texto(crudo.nombre) });
  }
  const asignacion: UmpAsignada[] = [];
  for (const crudo of lista(valor.asignacion)) {
    if (!esRegistro(crudo)) continue;
    const id_manzana = texto(crudo.id_manzana);
    const codigo = texto(crudo.codigo);
    const role = texto(crudo.role);
    if (!id_manzana || !codigo || !(ROLES_ASIGNADOS as readonly string[]).includes(role)) continue;
    asignacion.push({
      id_manzana,
      label: texto(crudo.label) || id_manzana,
      role: role as RolAsignado,
      codigo,
      origen: texto(crudo.origen) === "heredada" ? "heredada" : "explicita",
      parte: enteroONulo(crudo.parte),
      ambito_supervision: texto(crudo.ambito_supervision),
      supervisor_campo: texto(crudo.supervisor_campo),
    });
  }
  return {
    campaign_id: texto(valor.campaign_id),
    code_format: texto(valor.code_format) || "PXXX",
    equipo,
    asignacion,
    revision: entero(valor.asignacion_revision),
    sin_fuente: logico(valor.sin_fuente),
    stale: logico(valor.stale),
    desactualizada: logico(valor.desactualizada),
    huerfanas: entero(valor.huerfanas),
    codigos_fuera_del_equipo: lista(valor.codigos_fuera_del_equipo).map(texto).filter(Boolean),
    descartadas: entero(valor.descartadas),
    supervisores: normalizarSupervisores(valor.supervisores),
    ambitos_supervision: normalizarAmbitosDeSupervision(valor.ambitos_supervision),
    supervisores_fuera_de_la_muestra: lista(valor.supervisores_fuera_de_la_muestra).map(texto).filter(Boolean),
  };
}

export async function apiMaterialTerritorialAsignacion(campaignId: string): Promise<AsignacionTerritorial> {
  const qs = new URLSearchParams({ id: campaignId });
  const ruta = `/api/recopiladores/campaigns/territorial/asignacion?${qs.toString()}`;
  return normalizarAsignacionTerritorial(await lecturaCompartida(ruta, async () => handle<unknown>(await apiFetch(ruta, { headers: headers() }))));
}

/** La cuota de la hoja de una UMP, la misma que imprime su ficha: por sexo y por edad. */
export type CuotaDeHoja = { hombres: number; mujeres: number; total: number; edad: { rango: string; n: number }[] };

/** `null` si la UMP no está en la foto enviada o el motor no la calcula (la maqueta deja la tabla en esqueleto). */
export async function apiMaterialTerritorialCuotaHoja(campaignId: string, unitId: string): Promise<CuotaDeHoja | null> {
  const qs = new URLSearchParams({ id: campaignId, unidad: unitId });
  const crudo = await handle<unknown>(await apiFetch(`/api/recopiladores/campaigns/territorial/cuota-hoja?${qs.toString()}`, { headers: headers() }));
  const c = esRegistro(crudo) && esRegistro(crudo.cuota) ? crudo.cuota : null;
  if (!c) return null;
  const edad = lista(c.edad).flatMap((e) => (esRegistro(e) && texto(e.rango) ? [{ rango: texto(e.rango), n: entero(e.n) }] : []));
  return { hombres: entero(c.hombres), mujeres: entero(c.mujeres), total: entero(c.total), edad };
}

/**
 * El Estado que declaró campo en el Excel, por UMP (C7; es lo declarado, no el avance). Sólo las UMP con un Estado
 * escrito: id_manzana → "Finalizada", "En campo"…
 */
export async function apiMaterialTerritorialEstadoDeclarado(campaignId: string): Promise<Map<string, string>> {
  const qs = new URLSearchParams({ id: campaignId });
  const crudo = await handle<unknown>(await apiFetch(`/api/recopiladores/campaigns/territorial/asignacion/estado?${qs.toString()}`, { headers: headers() }));
  const out = new Map<string, string>();
  for (const u of esRegistro(crudo) ? lista(crudo.unidades) : []) {
    if (!esRegistro(u)) continue;
    const id = texto(u.id_manzana);
    const estado = texto(u.estado_declarado);
    if (id && estado) out.set(id, estado);
  }
  return out;
}

export async function apiMaterialTerritorialGuardarAsignacion(
  campaignId: string,
  /** En cuotas, cada fila puede llevar la parte de la cuota de esa persona. */
  asignacion: { id_manzana: string; codigo: string; parte?: number }[],
  expectedRevision: number,
  /** C7: lo declarado en el Excel leído; sin él, el backend conserva lo que había. */
  estados?: EstadoDeclarado[],
): Promise<AsignacionTerritorial> {
  return normalizarAsignacionTerritorial(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/territorial/asignacion", {
        method: "PUT",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, asignacion, expected_revision: expectedRevision, ...(estados ? { estados } : {}) }),
      }),
    ),
  );
}

/**
 * Guarda sólo los supervisores (etapa 9): sin `asignacion` en el cuerpo, la asignación guardada no cambia. Reemplaza
 * los guardados: `campo` lleva todas las claves con nombre, y la que no va queda sin supervisor. 422
 * `E_COLLECTION_TERRITORIAL_SUPERVISORES_INVALIDOS` si una clave no es de la muestra o un nombre pasa de 80.
 */
export async function apiMaterialTerritorialGuardarSupervisores(
  campaignId: string,
  supervisores: SupervisoresTerritoriales,
  expectedRevision: number,
): Promise<AsignacionTerritorial> {
  return normalizarAsignacionTerritorial(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/territorial/asignacion", {
        method: "PUT",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, supervisores, expected_revision: expectedRevision }),
      }),
    ),
  );
}

// ---- manzanas observadas que se conservan (collection_territorial_conservadas.R) ----

async function pedirConservadas(ruta: string, cuerpo: Record<string, unknown>): Promise<UnidadesTerritoriales> {
  return normalizarUnidadesTerritoriales(await handle<unknown>(await apiFetch(`/api/recopiladores/campaigns/territorial/conservadas${ruta}`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpo),
  })));
}

/** Conserva una manzana observada con una nota: deja de avisar por ese motivo. Devuelve las unidades. */
export function apiMaterialTerritorialConservar(campaignId: string, unitId: string, motivo: string, nota: string): Promise<UnidadesTerritoriales> {
  return pedirConservadas("", { id: campaignId, unit_id: unitId, motivo, nota });
}

/** Quita la constancia: la manzana vuelve a "Por revisar". */
export function apiMaterialTerritorialConservarQuitar(campaignId: string, unitId: string): Promise<UnidadesTerritoriales> {
  return pedirConservadas("/quitar", { id: campaignId, unit_id: unitId });
}

// ---- el Excel con el que campo asigna (checklist-formatos-campo C1/C3) ------------
//
//   POST campaigns/territorial/asignacion/excel     {id}  → {file_id, filename, umps}
//   POST campaigns/territorial/asignacion/importar  multipart {file, id}: lectura pura;
//        devuelve la propuesta UMP → código y las filas que no se pudieron leer. Se
//        guarda con apiMaterialTerritorialGuardarAsignacion.

export type ExcelAsignacion = { file_id: string; filename: string; umps: number } & CamposDeEntregable;

export type ProblemaDeFila = { fila: number; id_manzana: string; valor: string; motivo: string };

/** C7: Estado y fechas que campo declara por UMP (no es avance: el avance sale de Kobo). */
export type EstadoDeclarado = {
  id_manzana: string;
  estado_declarado: string;
  fecha_salida: string;
  fecha_entrega: string;
  /** P2: totales de la hoja de consolidados transcritos por campo, por código de resultado. */
  conteos: Record<string, number>;
  /** Lo que escribió campo en Observaciones, en la hoja Asignación y en el Registro del coordinador. */
  observaciones?: string;
  observaciones_registro?: string;
  /** Registro del coordinador: vuelve al guardar tal como lo leyó el motor, que es quien lo valida. */
  efectivas?: { sexo: Record<string, number>; edad: Record<string, number> };
  fecha_visita?: string;
  se_reemplaza?: string;
  supervision?: Record<string, number>;
  total_reportado?: number | null;
};

const conteosDe = (valor: unknown): Record<string, number> => (esRegistro(valor)
  ? Object.fromEntries(Object.entries(valor).flatMap(([k, v]) => { const n = enteroONulo(v); return n === null || n < 0 ? [] : [[k, n]]; }))
  : {});

export type ImportacionAsignacion = {
  propuesta: { id_manzana: string; codigo: string; parte?: number }[];
  estados: EstadoDeclarado[];
  /** UMP con un Estado distinto de «Pendiente». */
  estados_declarados: number;
  /** UMP con conteos por código transcritos (P2). */
  conteos_declarados: number;
  problemas: ProblemaDeFila[];
  titulares: number;
  titulares_con_encuestador: number;
  filas_sin_encuestador: number;
  /** UMP que hoy tienen encuestador y lo perderían al aplicar (aplicar reemplaza todo). */
  pierden_encuestador: number;
  por_encuestador: { codigo: string; nombre: string; umps: number }[];
  /** El archivo se generó con otra muestra enviada. */
  otra_muestra: boolean;
  nota: string;
};

export function normalizarImportacionAsignacion(valor: unknown): ImportacionAsignacion {
  if (!esRegistro(valor)) throw new Error("El backend devolvió una lectura del Excel inválida.");
  const resumen = esRegistro(valor.resumen) ? valor.resumen : {};
  const propuesta = lista(valor.propuesta)
    .filter(esRegistro)
    .map((p) => {
      // En cuotas, la parte de la zona que lleva cada persona.
      const parte = enteroONulo(p.parte);
      return { id_manzana: texto(p.id_manzana), codigo: texto(p.codigo), ...(parte === null ? {} : { parte }) };
    })
    .filter((p) => p.id_manzana && p.codigo);
  const problemas = lista(valor.problemas)
    .filter(esRegistro)
    .map((p) => ({ fila: entero(p.fila), id_manzana: texto(p.id_manzana), valor: texto(p.valor), motivo: texto(p.motivo) }));
  const por_encuestador = lista(valor.por_encuestador)
    .filter(esRegistro)
    .map((p) => ({ codigo: texto(p.codigo), nombre: texto(p.nombre), umps: entero(p.umps) }))
    .filter((p) => p.codigo);
  const estados = lista(valor.estados)
    .filter(esRegistro)
    .map((e) => ({
      id_manzana: texto(e.id_manzana),
      estado_declarado: texto(e.estado_declarado),
      fecha_salida: texto(e.fecha_salida),
      fecha_entrega: texto(e.fecha_entrega),
      conteos: conteosDe(e.conteos),
      observaciones: texto(e.observaciones),
      observaciones_registro: texto(e.observaciones_registro),
      efectivas: {
        sexo: conteosDe(esRegistro(e.efectivas) ? e.efectivas.sexo : null),
        edad: conteosDe(esRegistro(e.efectivas) ? e.efectivas.edad : null),
      },
      fecha_visita: texto(e.fecha_visita),
      se_reemplaza: texto(e.se_reemplaza),
      supervision: conteosDe(e.supervision),
      total_reportado: enteroONulo(e.total_reportado),
    }))
    .filter((e) => e.id_manzana);
  return {
    propuesta,
    estados,
    estados_declarados: entero(resumen.estados_declarados),
    conteos_declarados: entero(resumen.conteos_declarados),
    problemas,
    titulares: entero(resumen.titulares),
    titulares_con_encuestador: entero(resumen.titulares_con_encuestador),
    filas_sin_encuestador: entero(resumen.filas_sin_encuestador),
    pierden_encuestador: entero(resumen.pierden_encuestador),
    por_encuestador,
    otra_muestra: logico(valor.otra_muestra),
    nota: texto(valor.nota),
  };
}

export async function apiMaterialTerritorialExcelAsignacion(campaignId: string): Promise<ExcelAsignacion> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/territorial/asignacion/excel", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId }),
    }),
  );
  const o = esRegistro(r) ? r : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió el Excel de asignación.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename), umps: entero(o.umps) };
}

export async function apiMaterialTerritorialImportarAsignacion(campaignId: string, archivo: File): Promise<ImportacionAsignacion> {
  const fd = new FormData();
  fd.append("file", archivo, archivo.name);
  fd.append("id", campaignId);
  return normalizarImportacionAsignacion(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/territorial/asignacion/importar", { method: "POST", headers: headers(), body: fd }),
    ),
  );
}

// ---- códigos de resultado y hojas de campo (D1) ----------------------------------
//
//   GET/PUT campaigns/territorial/formatos   números fijos 1–8 y 99, todos los rótulos editables (K1)
//       2/3/5/99, uso del 99, columna del criterio y caras de la hoja de ruteo.
//   POST campaigns/territorial/papel         {id, pieza, unidad?, alcance} → PDF.

export type GrupoDeCodigo = "no_aplicada" | "efectiva" | "manzana";

export type CodigoDeResultado = { codigo: string; rotulo: string; grupo: GrupoDeCodigo; editable: boolean };

/** Fijo: núcleo (1, 4, 6, 7, 8), siempre en uso. Editable: 2, 3, 5 y 99, con "Se usa". Propio: del estudio, desde el 10. */
export type TipoDeCodigo = "fijo" | "editable" | "propio";

/** Una fila de la tabla de códigos de la pantalla: todos, también los que no se usan. */
export type FilaDeCodigo = CodigoDeResultado & { tipo: TipoDeCodigo; se_usa: boolean };

export type ResultadoPropio = { codigo: string; rotulo: string };

export type FormatosTerritoriales = {
  codigos: CodigoDeResultado[];
  /** «planner» cuando Material aún no guardó su catálogo y muestra el que el estudio tenía en el Planner (respaldo, ADR 0123); al guardar pasa a «material». */
  origen_codigos: "material" | "planner";
  editables: string[];
  /** Los rótulos de 2, 3, 5 y 99, también el del 99 cuando no se usa. */
  rotulos: Record<string, string>;
  con_99: boolean;
  columna_criterio: string;
  caras_ruteo: 1 | 2;
  /** Columnas opcionales del registro de la hoja de consolidados (acogida: Mz., NSE, Hora final). */
  extras_consolidado: string[];
  extras_disponibles: { id: string; rotulo: string }[];
  /** Columnas opcionales de la hoja de ruteo (ACNUR: Mz. y N.º de encuesta; Ser Adolescente: SUP.). */
  extras_ruteo: string[];
  extras_ruteo_disponibles: { id: string; rotulo: string }[];
  /** Todos los códigos con Tipo y "Se usa" (la tabla de Códigos de resultado); `codigos` son sólo los que se usan. */
  tabla: FilaDeCodigo[];
  /** "Se usa" de los editables (2, 3, 5 y 99). */
  en_uso: Record<string, boolean>;
  propios: ResultadoPropio[];
  propio_min: number;
  propio_max: number;
  rotulo_max: number;
  revision: number;
};

export type CambioDeFormatos = Partial<{
  rotulos: Record<string, string>;
  con_99: boolean;
  columna_criterio: string;
  caras_ruteo: 1 | 2;
  extras_consolidado: string[];
  extras_ruteo: string[];
  en_uso: Record<string, boolean>;
  /** La lista entera de resultados propios: la que no va se quita. */
  propios: ResultadoPropio[];
}>;

const TIPOS_DE_CODIGO: readonly TipoDeCodigo[] = ["fijo", "editable", "propio"];

const GRUPOS: readonly GrupoDeCodigo[] = ["no_aplicada", "efectiva", "manzana"];

export function normalizarFormatosTerritoriales(valor: unknown): FormatosTerritoriales {
  const o = esRegistro(valor) ? valor : {};
  const codigos = lista(o.codigos).flatMap((c): CodigoDeResultado[] => {
    if (!esRegistro(c)) return [];
    const codigo = texto(c.codigo);
    const grupo = texto(c.grupo) as GrupoDeCodigo;
    return codigo ? [{ codigo, rotulo: texto(c.rotulo), grupo: GRUPOS.includes(grupo) ? grupo : "no_aplicada", editable: logico(c.editable) }] : [];
  });
  return {
    codigos,
    origen_codigos: texto(o.origen_codigos) === "planner" ? "planner" : "material",
    editables: lista(o.editables).map(texto).filter(Boolean),
    rotulos: esRegistro(o.rotulos) ? Object.fromEntries(Object.entries(o.rotulos).map(([k, v]) => [k, texto(v)])) : {},
    con_99: logico(o.con_99),
    columna_criterio: texto(o.columna_criterio),
    caras_ruteo: enteroONulo(o.caras_ruteo) === 1 ? 1 : 2,
    extras_consolidado: lista(o.extras_consolidado).map(texto).filter(Boolean),
    extras_disponibles: lista(o.extras_disponibles).flatMap((x) => (esRegistro(x) && texto(x.id) ? [{ id: texto(x.id), rotulo: texto(x.rotulo) || texto(x.id) }] : [])),
    extras_ruteo: lista(o.extras_ruteo).map(texto).filter(Boolean),
    extras_ruteo_disponibles: lista(o.extras_ruteo_disponibles).flatMap((x) => (esRegistro(x) && texto(x.id) ? [{ id: texto(x.id), rotulo: texto(x.rotulo) || texto(x.id) }] : [])),
    tabla: lista(o.tabla).flatMap((c): FilaDeCodigo[] => {
      if (!esRegistro(c)) return [];
      const codigo = texto(c.codigo);
      const grupo = texto(c.grupo) as GrupoDeCodigo;
      const tipo = texto(c.tipo) as TipoDeCodigo;
      if (!codigo) return [];
      const tipoLeido = TIPOS_DE_CODIGO.includes(tipo) ? tipo : "editable";
      return [{
        codigo,
        rotulo: texto(c.rotulo),
        grupo: GRUPOS.includes(grupo) ? grupo : "no_aplicada",
        editable: logico(c.editable),
        tipo: tipoLeido,
        // Un fijo siempre se usa, aunque el valor no llegue.
        se_usa: tipoLeido === "fijo" || logico(c.se_usa),
      }];
    }),
    en_uso: esRegistro(o.en_uso) ? Object.fromEntries(Object.entries(o.en_uso).map(([k, v]) => [k, logico(v)])) : {},
    propios: lista(o.propios).flatMap((p) => (esRegistro(p) && texto(p.codigo) ? [{ codigo: texto(p.codigo), rotulo: texto(p.rotulo) }] : [])),
    propio_min: enteroONulo(o.propio_min) ?? 10,
    propio_max: enteroONulo(o.propio_max) ?? 98,
    rotulo_max: enteroONulo(o.rotulo_max) ?? 60,
    revision: entero(o.revision),
  };
}

export async function apiMaterialTerritorialFormatos(campaignId: string): Promise<FormatosTerritoriales> {
  const qs = new URLSearchParams({ id: campaignId });
  const ruta = `/api/recopiladores/campaigns/territorial/formatos?${qs.toString()}`;
  return normalizarFormatosTerritoriales(await lecturaCompartida(ruta, async () => handle<unknown>(await apiFetch(ruta, { headers: headers() }))));
}

export async function apiMaterialTerritorialGuardarFormatos(
  campaignId: string,
  cambio: CambioDeFormatos,
  expectedRevision: number,
): Promise<FormatosTerritoriales> {
  return normalizarFormatosTerritoriales(
    await handle<unknown>(
      await apiFetch("/api/recopiladores/campaigns/territorial/formatos", {
        method: "PUT",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify({ id: campaignId, ...cambio, expected_revision: expectedRevision }),
      }),
    ),
  );
}

/**
 * `conteo` es la hoja por zona de un territorial por cuotas (ADR 0125 §2); el backend la niega en UMP.
 * `leeme` es el LEEME de impresión de toda la campaña (Markdown): no se pide por UMP.
 */
export type PiezaDePapel = "ruteo" | "consolidados" | "conteo" | "leeme";

/** `umps` y `paginas` son null cuando la pieza no las trae (el LEEME no es una hoja por unidad). */
export type HojaDePapel = { file_id: string; filename: string; umps: number | null; paginas: number | null } & CamposDeEntregable;

export async function apiMaterialTerritorialPapel(
  campaignId: string,
  pieza: PiezaDePapel,
  /** `dim_columnas` (sólo conteo): la clave de la dimensión de la cuota que va en columnas; sin ella, la primera. */
  opciones: { unidad?: string; alcance?: "titulares" | "todas" | "pendientes"; dim_columnas?: string } = {},
): Promise<HojaDePapel> {
  const r = await handle<unknown>(
    await apiFetch("/api/recopiladores/campaigns/territorial/papel", {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ id: campaignId, pieza, ...opciones }),
    }),
  );
  const o = esRegistro(r) ? r : {};
  const file_id = texto(o.file_id);
  if (!file_id) throw new Error("El backend no devolvió la hoja.");
  return { ...camposDeEntregable(o), file_id, filename: texto(o.filename), umps: enteroONulo(o.umps), paginas: enteroONulo(o.paginas) };
}

