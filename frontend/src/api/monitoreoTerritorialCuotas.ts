// monitoreoTerritorialCuotas.ts — Monitoreo territorial con dimensiones de cuota declaradas (ADR 0147).
//
// Dos contratos del backend:
//   - `dashboard.cuotas` con `schema = "monitoreo_territorial_cuotas_v2"` y `declarado = true`: el avance por
//     unidad de cuota (zona o sede), por celda del catálogo, por ficha y el consumo del tope por centro poblado
//     (api/R/monitoreo_territorial_cuotas_declaradas.R y monitoreo_territorial_cuotas_fichas.R);
//   - `GET/POST /api/monitoreo/territorial/dimensiones`: qué columna de la base trae cada dimensión
//     (api/R/monitoreo_territorial_dimensiones.R).
//
// Regla de las cifras: una dimensión sin variable publica `efectivas = NA` (en JSON `null` o "NA"). Aquí queda
// `null` y la pantalla dice "sin variable"; nunca se convierte en 0. Un envío heredado (sin `declarado`) no pasa
// por aquí: `normalizarCuotasDeclaradas` devuelve `null` y el tablero de siempre lo lee (avance/porZonaModelo.ts).

import { apiFetch, handle, headers } from "./core";
import {
  normalizarAvisoCuota,
  normalizarDimensionCuota,
  normalizarFiltroEdad,
  type CeldaCuota,
  type DimensionCuota,
  type FiltroEdad,
  type NivelCuota,
} from "./cuotasDimensiones";
import { booleano, enteroONulo, escalar, lista, numeroONulo, registro, texto } from "./normalizarR";

export const ESQUEMA_CUOTAS_DECLARADAS = "monitoreo_territorial_cuotas_v2";
export const ESQUEMA_MAPEO_DIMENSIONES = "monitoreo_territorial_dimensiones_v1";

// ---------- Tipos del avance ----------

export type EstadoDeCuota = "cumple" | "falta" | "sin_variable" | "referencial";
export type EstadoDeColumna = "mapeada" | "sin_variable" | "columna_ausente";

export type DimensionConColumna = DimensionCuota & { columna: string; estado: EstadoDeColumna; motivo: string };

export type CifraDeCelda = {
  celda: CeldaCuota;
  rotulo: string;
  meta: number;
  /** `null`: la celda tiene una dimensión sin variable en la base. */
  efectivas: number | null;
  enObservacion: number | null;
  falta: number | null;
  excedente: number | null;
  caracter: "meta" | "referencial";
  estado: EstadoDeCuota;
  /** Con una dimensión referencial la celda no se exige: su cuota viaja como referencia. */
  referencia: number | null;
};

export type PerfilFaltante = { celda: CeldaCuota; rotulo: string; meta: number; efectivas: number | null; falta: number };

export type AmbitoDeAvance = {
  id: string;
  nombre: string;
  tipo: "zonas" | "area";
  /** Nivel fijo de las dimensiones que no van dentro de la ficha (`{clave: codigo}`); se rotula con el catálogo. */
  estrato: CeldaCuota;
  meta: number | null;
  efectivas: number | null;
  falta: number | null;
  faltanPorPerfil: PerfilFaltante[];
  perfilMasAtrasado: PerfilFaltante | null;
};

export type ValorSinCelda = { valor: string; n: number };
export type SinCeldaDeDimension = { clave: string; n: number; conEtiqueta: number; valores: ValorSinCelda[] };

export type UnidadDeAvance = {
  tipo: "zona" | "sede";
  id: string;
  nombre: string;
  sede: string | null;
  zonas: string[];
  dimensiones: string[];
  /** Encuestas efectivas dentro del filtro de edad en la unidad. */
  meta: number;
  efectivas: number;
  enObservacion: number;
  celdas: CifraDeCelda[];
  /** Lo que se exige: las celdas, o colapsadas sobre las dimensiones referenciales. */
  exigidas: CifraDeCelda[];
  unidades: number;
  unidadesCompletas: number;
  /** `null` si alguna celda exigida no tiene variable. */
  falta: number | null;
  excedente: number | null;
  faltanPorPerfil: PerfilFaltante[];
  perfilMasAtrasado: PerfilFaltante | null;
  ambitos: AmbitoDeAvance[];
  sinCelda: number;
  sinCeldaPorDimension: SinCeldaDeDimension[];
};

export type MetaDeFicha = {
  celda: CeldaCuota;
  rotulo: string;
  meta: number;
  efectivas: number | null;
  /** Lo que cuenta para cerrar la meta: el excedente no suma. */
  cuenta: number | null;
  excedente: number | null;
  falta: number | null;
  completa: boolean | null;
};

export type EstadoDeFicha = "completa" | "en_curso" | "sin_iniciar" | "sin_variable";

export type FichaDeAvance = {
  id: string;
  ump: number;
  sede: string | null;
  zonaOArea: string;
  estratoRotulo: string;
  rango: { desde: number; hasta: number } | null;
  areaAsignada: string[];
  topePorPunto: number | null;
  encuestador: string;
  metas: MetaDeFicha[];
  meta: number;
  /** Suma de lo que cuenta en cada meta (sin el excedente). */
  avance: number | null;
  excedente: number | null;
  falta: number | null;
  efectivas: number | null;
  fueraDeCelda: number | null;
  completa: boolean | null;
  estado: EstadoDeFicha;
};

export type AvanceDeFichas = {
  /** El mapeo ata la columna del número de ficha y la base la trae. */
  disponible: boolean;
  columna: string;
  total: number;
  completas: number;
  enCurso: number;
  sinIniciar: number;
  /** Encuestas cuyo número de ficha no es de una ficha del envío; `null` sin columna. */
  sinFicha: number | null;
  items: FichaDeAvance[];
};

export type EstadoDeCentro = "excede" | "en_tope" | "disponible" | "sin_variable";

export type CentroConTope = {
  codigo: string;
  nombre: string;
  tope: number | null;
  efectivas: number | null;
  exceso: number | null;
  disponibles: number | null;
  estado: EstadoDeCentro;
};

export type TopeDeArea = {
  sede: string;
  ambito: string;
  nombre: string;
  topePorPunto: number | null;
  disponible: boolean;
  porFicha: boolean;
  centros: CentroConTope[];
  sinCentro: number | null;
  fueraDeLista: number;
  excedidos: number;
};

export type AvisoDeCuotas = { nivel: string; codigo: string; mensaje: string; dimension: string | null };

export type CuotasDeclaradas = {
  dimensiones: DimensionConColumna[];
  filtroEdad: FiltroEdad | null;
  unidades: UnidadDeAvance[];
  fichas: AvanceDeFichas | null;
  topes: TopeDeArea[];
  total: {
    meta: number | null;
    efectivas: number | null;
    celdas: number;
    celdasCompletas: number;
    unidades: number;
    unidadesCompletas: number;
    falta: number | null;
    excedente: number | null;
  };
  sinZona: number;
  sinCelda: number;
  sinCeldaPorDimension: { clave: string; n: number }[];
  fueraDelFiltro: { n: number; min: number | null; max: number | null; mensaje: string };
  avisos: AvisoDeCuotas[];
};

// ---------- Lectores ----------

/** Un entero o `null`: el NA de R ("NA" o `null`) no se vuelve cero. */
const cifra = (x: unknown): number | null => enteroONulo(x);
const n0 = (x: unknown): number => enteroONulo(x) ?? 0;
const textos = (x: unknown): string[] => (Array.isArray(x) ? x : x == null ? [] : [x]).map(texto).filter(Boolean);
const logicoONulo = (x: unknown): boolean | null => {
  const v = escalar(x);
  if (v === true || v === false) return v;
  if (v === "TRUE" || v === "true") return true;
  if (v === "FALSE" || v === "false") return false;
  return null;
};

function celdaDe(x: unknown): CeldaCuota {
  const out: CeldaCuota = {};
  for (const [k, v] of Object.entries(registro(x))) {
    const t = texto(v);
    if (t) out[k] = t;
  }
  return out;
}

const ESTADOS_CUOTA: readonly EstadoDeCuota[] = ["cumple", "falta", "sin_variable", "referencial"];

function estadoDeCuota(x: unknown, efectivas: number | null, meta: number): EstadoDeCuota {
  const t = texto(x);
  if ((ESTADOS_CUOTA as readonly string[]).includes(t)) return t as EstadoDeCuota;
  if (efectivas == null) return "sin_variable";
  return efectivas >= meta ? "cumple" : "falta";
}

function cifraDeCelda(r: Record<string, unknown>): CifraDeCelda {
  const meta = n0(r.meta);
  const efectivas = cifra(r.efectivas);
  return {
    celda: celdaDe(r.celda),
    rotulo: texto(r.rotulo),
    meta,
    efectivas,
    enObservacion: cifra(r.en_observacion),
    falta: cifra(r.falta),
    excedente: cifra(r.excedente),
    caracter: texto(r.caracter) === "referencial" ? "referencial" : "meta",
    estado: estadoDeCuota(r.estado_cuota, efectivas, meta),
    referencia: cifra(r.referencia),
  };
}

function perfil(x: unknown): PerfilFaltante | null {
  const r = registro(escalar(x));
  if (!Object.keys(r).length) return null;
  return { celda: celdaDe(r.celda), rotulo: texto(r.rotulo), meta: n0(r.meta), efectivas: cifra(r.efectivas), falta: n0(r.falta) };
}

const perfiles = (x: unknown): PerfilFaltante[] => lista(x).map(perfil).filter((p): p is PerfilFaltante => p != null);

function sinCeldaPorDimension(x: unknown): SinCeldaDeDimension[] {
  return Object.entries(registro(x)).map(([clave, v]) => {
    const r = registro(v);
    return {
      clave,
      n: n0(r.n),
      conEtiqueta: n0(r.con_etiqueta),
      valores: lista(r.valores).map((w) => ({ valor: texto(w.valor), n: n0(w.n) })),
    };
  });
}

function unidad(r: Record<string, unknown>): UnidadDeAvance {
  return {
    tipo: texto(r.tipo) === "sede" ? "sede" : "zona",
    id: texto(r.id) || texto(r.id_zona),
    nombre: texto(r.nombre) || texto(r.id),
    sede: texto(r.sede) || null,
    zonas: textos(r.zonas),
    dimensiones: textos(r.dimensiones),
    meta: n0(r.meta),
    efectivas: n0(r.efectivas),
    enObservacion: n0(r.en_observacion),
    celdas: lista(r.celdas).map(cifraDeCelda),
    exigidas: lista(r.exigidas).map(cifraDeCelda),
    unidades: n0(r.unidades),
    unidadesCompletas: n0(r.unidades_completas),
    falta: cifra(r.falta),
    excedente: cifra(r.excedente),
    faltanPorPerfil: perfiles(r.faltan_por_perfil),
    perfilMasAtrasado: perfil(r.perfil_mas_atrasado),
    ambitos: lista(r.ambitos).map((a) => ({
      id: texto(a.id),
      nombre: texto(a.nombre) || texto(a.id),
      tipo: texto(a.tipo) === "area" ? "area" as const : "zonas" as const,
      estrato: celdaDe(a.estrato),
      meta: cifra(a.meta),
      efectivas: cifra(a.efectivas),
      falta: cifra(a.falta),
      faltanPorPerfil: perfiles(a.faltan_por_perfil),
      perfilMasAtrasado: perfil(a.perfil_mas_atrasado),
    })),
    sinCelda: n0(r.sin_celda),
    sinCeldaPorDimension: sinCeldaPorDimension(r.sin_celda_por_dimension),
  };
}

const ESTADOS_FICHA: readonly EstadoDeFicha[] = ["completa", "en_curso", "sin_iniciar", "sin_variable"];

function ficha(r: Record<string, unknown>): FichaDeAvance {
  const rango = registro(r.rango_encuestas);
  const desde = enteroONulo(rango.desde);
  const hasta = enteroONulo(rango.hasta);
  const estado = texto(r.estado);
  return {
    id: texto(r.id),
    ump: n0(r.ump),
    sede: texto(r.sede) || null,
    zonaOArea: texto(r.zona_o_area),
    estratoRotulo: texto(r.estrato_rotulo),
    rango: desde != null && hasta != null ? { desde, hasta } : null,
    areaAsignada: textos(r.area_asignada),
    topePorPunto: cifra(r.tope_por_punto),
    encuestador: texto(r.encuestador),
    metas: lista(r.metas).map((m) => ({
      celda: celdaDe(m.celda),
      rotulo: texto(m.rotulo),
      meta: n0(m.meta),
      efectivas: cifra(m.efectivas),
      cuenta: cifra(m.cuenta),
      excedente: cifra(m.excedente),
      falta: cifra(m.falta),
      completa: logicoONulo(m.completa),
    })),
    meta: n0(r.meta),
    avance: cifra(r.avance),
    excedente: cifra(r.excedente),
    falta: cifra(r.falta),
    efectivas: cifra(r.efectivas),
    fueraDeCelda: cifra(r.fuera_de_celda),
    completa: logicoONulo(r.completa),
    estado: (ESTADOS_FICHA as readonly string[]).includes(estado) ? (estado as EstadoDeFicha) : "sin_variable",
  };
}

function fichas(x: unknown): AvanceDeFichas | null {
  const r = registro(escalar(x));
  if (!Object.keys(r).length) return null;
  const items = lista(r.items).map(ficha);
  return {
    disponible: booleano(r.disponible),
    columna: texto(r.columna),
    total: enteroONulo(r.total) ?? items.length,
    completas: n0(r.completas),
    enCurso: n0(r.en_curso),
    sinIniciar: n0(r.sin_iniciar),
    sinFicha: cifra(r.sin_ficha),
    items,
  };
}

const ESTADOS_CENTRO: readonly EstadoDeCentro[] = ["excede", "en_tope", "disponible", "sin_variable"];

function tope(r: Record<string, unknown>): TopeDeArea {
  return {
    sede: texto(r.sede),
    ambito: texto(r.ambito),
    nombre: texto(r.nombre) || texto(r.ambito),
    topePorPunto: cifra(r.tope_por_punto),
    disponible: booleano(r.disponible),
    porFicha: booleano(r.por_ficha),
    centros: lista(r.centros).map((c) => {
      const estado = texto(c.estado);
      return {
        codigo: texto(c.codigo),
        nombre: texto(c.nombre) || texto(c.codigo),
        tope: cifra(c.tope),
        efectivas: cifra(c.efectivas),
        exceso: cifra(c.exceso),
        disponibles: cifra(c.disponibles),
        estado: (ESTADOS_CENTRO as readonly string[]).includes(estado) ? (estado as EstadoDeCentro) : "sin_variable",
      };
    }),
    sinCentro: cifra(r.sin_centro),
    fueraDeLista: n0(r.fuera_de_lista),
    excedidos: n0(r.excedidos),
  };
}

const ESTADOS_COLUMNA: readonly EstadoDeColumna[] = ["mapeada", "sin_variable", "columna_ausente"];
const estadoDeColumna = (x: unknown): EstadoDeColumna => {
  const t = texto(x);
  return (ESTADOS_COLUMNA as readonly string[]).includes(t) ? (t as EstadoDeColumna) : "sin_variable";
};

/** ¿El tablero trae el avance de un envío con dimensiones declaradas? */
export function esCuotasDeclaradas(raw: unknown): boolean {
  const r = registro(escalar(raw));
  return texto(r.kind) === "cuotas" && (texto(r.schema) === ESQUEMA_CUOTAS_DECLARADAS || booleano(r.declarado));
}

/**
 * `dashboard.cuotas` de un envío declarado; `null` si no es (envío heredado, por UMP o corte sin cuotas).
 * No lanza: una pieza ausente queda vacía y una cifra NA queda `null`.
 */
export function normalizarCuotasDeclaradas(raw: unknown): CuotasDeclaradas | null {
  if (!esCuotasDeclaradas(raw)) return null;
  const r = registro(escalar(raw));
  const dimensiones: DimensionConColumna[] = lista(r.dimensiones).map((d) => ({
    ...normalizarDimensionCuota(d),
    columna: texto(d.columna),
    estado: estadoDeColumna(d.estado),
    motivo: texto(d.motivo),
  }));
  const unidadesRaw = lista(r.unidades).length ? lista(r.unidades) : lista(r.zonas);
  const total = registro(r.total);
  const fuera = registro(r.fuera_del_filtro);
  return {
    dimensiones,
    filtroEdad: normalizarFiltroEdad(r.filtro_edad),
    unidades: unidadesRaw.map(unidad),
    fichas: fichas(r.fichas),
    topes: lista(r.topes).map(tope),
    total: {
      meta: cifra(total.meta),
      efectivas: cifra(total.efectivas),
      celdas: n0(total.celdas),
      celdasCompletas: n0(total.celdas_completas),
      unidades: n0(total.unidades),
      unidadesCompletas: n0(total.unidades_completas),
      falta: cifra(total.falta),
      excedente: cifra(total.excedente),
    },
    sinZona: n0(r.sin_zona),
    sinCelda: n0(r.sin_celda),
    sinCeldaPorDimension: Object.entries(registro(r.sin_celda_por_dimension))
      .map(([clave, v]) => ({ clave, n: n0(v) }))
      .filter((x) => x.n > 0),
    fueraDelFiltro: { n: n0(fuera.n), min: cifra(fuera.min), max: cifra(fuera.max), mensaje: texto(fuera.message) },
    avisos: lista(r.avisos).map((a) => {
      const base = normalizarAvisoCuota(a);
      return base ? { nivel: texto(a.level) || "warn", codigo: base.codigo, mensaje: base.mensaje, dimension: texto(a.dimension) || null } : null;
    }).filter((a): a is AvisoDeCuotas => a != null),
  };
}

// ---------- Mapeo de dimensiones a columnas ----------

export type FuenteDeDimension = "sex_var" | "age_var" | "mapeo";

export type FilaDeMapeo = {
  clave: string;
  etiqueta: string;
  tipo: DimensionCuota["tipo"] | "operativa";
  niveles: NivelCuota[];
  fuente: FuenteDeDimension;
  columna: string;
  columnaResuelta: string;
  estado: EstadoDeColumna;
  /** El texto de la pregunta en el formulario; `null` si no se encontró (nunca el nombre de la columna). */
  etiquetaPregunta: string | null;
  /** Sólo en las especiales: el envío trae fichas o áreas de centros poblados. */
  aplica: boolean;
};

/** Una columna de la base con un valor de ejemplo y su cobertura (proporción de 0 a 1). */
export type ColumnaDeLaBase = { nombre: string; ejemplo: string; noVacios: number; cobertura: number | null };

export type MapeoDeDimensiones = {
  fase: string;
  declarado: boolean;
  dimensiones: FilaDeMapeo[];
  especiales: FilaDeMapeo[];
  filtroEdad: FiltroEdad | null;
  mapeo: Record<string, string>;
  columnas: ColumnaDeLaBase[];
};

function filaDeMapeo(r: Record<string, unknown>, especial: boolean): FilaDeMapeo {
  const tipoTexto = texto(r.tipo);
  const tipo: FilaDeMapeo["tipo"] = especial || tipoTexto === "operativa"
    ? "operativa"
    : normalizarDimensionCuota(r).tipo;
  const fuenteTexto = texto(r.fuente);
  const fuente: FuenteDeDimension = fuenteTexto === "sex_var" || fuenteTexto === "age_var" ? fuenteTexto : "mapeo";
  const columna = texto(r.columna);
  const pregunta = texto(r.etiqueta_pregunta);
  return {
    clave: texto(r.clave),
    etiqueta: texto(r.etiqueta) || texto(r.clave),
    tipo,
    niveles: tipo === "operativa" ? [] : normalizarDimensionCuota(r).niveles,
    fuente,
    columna,
    columnaResuelta: texto(r.columna_resuelta),
    estado: estadoDeColumna(r.estado),
    // Un rótulo que no es más que el nombre de la columna no es la pregunta: se omite.
    etiquetaPregunta: pregunta && pregunta !== columna && pregunta !== "NA" ? pregunta : null,
    aplica: especial ? booleano(r.aplica) : true,
  };
}

export function normalizarMapeoDeDimensiones(raw: unknown): MapeoDeDimensiones {
  const r = registro(escalar(raw));
  const mapeo: Record<string, string> = {};
  for (const [k, v] of Object.entries(registro(r.mapeo))) {
    const t = texto(v);
    if (t) mapeo[k] = t;
  }
  return {
    fase: texto(r.fase),
    declarado: booleano(r.declarado),
    dimensiones: lista(r.dimensiones).map((d) => filaDeMapeo(d, false)).filter((d) => d.clave),
    especiales: lista(r.especiales).map((d) => filaDeMapeo(d, true)).filter((d) => d.clave),
    filtroEdad: normalizarFiltroEdad(r.filtro_edad),
    mapeo,
    columnas: lista(r.columnas)
      .map((c) => ({ nombre: texto(c.nombre), ejemplo: texto(c.ejemplo), noVacios: n0(c.no_vacios), cobertura: numeroONulo(c.cobertura) }))
      .filter((c) => c.nombre),
  };
}

const RUTA_DIMENSIONES = "/api/monitoreo/territorial/dimensiones";

export async function getMonitoreoTerritorialDimensiones(fase?: string): Promise<MapeoDeDimensiones> {
  const qs = fase ? `?fase=${encodeURIComponent(fase)}` : "";
  return normalizarMapeoDeDimensiones(await handle<unknown>(await apiFetch(`${RUTA_DIMENSIONES}${qs}`, { headers: headers() })));
}

/** Guarda el mapeo de las claves que cambian (`""` lo quita); el servidor valida y responde 422 con su causa. */
export async function postMonitoreoTerritorialDimensiones(cuerpo: { fase?: string; mapeo: Record<string, string> }): Promise<MapeoDeDimensiones> {
  return normalizarMapeoDeDimensiones(await handle<unknown>(await apiFetch(RUTA_DIMENSIONES, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpo),
  })));
}
