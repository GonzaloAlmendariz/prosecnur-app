// dashboardTableroDiferencias.ts — cliente de la tarjeta de diferencias del menú de una opción
// (contrato E3, sección 20; `api/R/dashboard_tablero_diferencias.R`).
//
//   POST /api/dashboard/tablero/diferencias  {variable, codigo, por, otra?, corte?, bloque?, base_datos?}
//
// Lectura pura: no guarda el documento ni marca el proyecto. El navegador solo transporta: ninguna
// diferencia, porcentaje ni marca se calcula aquí. Los valores llegan en proporción de 0 a 1 y así se
// entregan; la marca se dibuja mirando `marca`, no `veredicto`.
//
// El normalizador es defensivo con la forma que R da a lo que serializa (escalares en arreglos de un
// elemento, listas vacías como `{}`, `NA` como `null` o la cadena "NA") y no inventa valores: lo que
// falta queda en `null` o vacío, nunca en cero. Un valor fuera de una lista cerrada no se descarta en
// silencio:
//   - `modo`, `estado` y `proteccion` de una respuesta o de una parte son lo que decide cómo se dibuja la
//     tarjeta: si vienen desconocidos, `normalizarRespuestaDeDiferencias` lanza
//     `ErrorDeRespuestaDeDiferencias`;
//   - los demás (veredicto, dirección, motivos, estado de celda, estado del total, regla) quedan en `null`
//     y el valor recibido se anota en `anomalias`, que la pantalla puede mostrar o registrar.
//
// No se reexporta desde el barrel `client.ts`.

import { ApiError, apiFetch, handle, headers } from "./core";
import { errorDeBaseDe } from "./dashboardTablero";
import type { Filtro } from "../features/dashboard/tablero/modelo/tipos";

const RUTA = "/api/dashboard/tablero/diferencias";

export const E_TABLERO_DIFERENCIAS = "E_TABLERO_DIFERENCIAS";
export const E_TABLERO_CORTE = "E_TABLERO_CORTE";
const CODIGOS_DE_LA_TARJETA: readonly string[] = [E_TABLERO_DIFERENCIAS, E_TABLERO_CORTE];

/** Valor de `por` para comparar la opción con cada filtro declarado del tablero. */
export const POR_TOTAL = "total";

// --- Listas cerradas del motor ----------------------------------------------------------------------

export const MODOS_DE_DIFERENCIAS = ["por", "total", "otra"] as const;
export type ModoDeDiferencias = (typeof MODOS_DE_DIFERENCIAS)[number];

export const ESTADOS_DE_DIFERENCIAS = ["con_marcas", "ninguna", "abstencion", "sin_prueba"] as const;
export type EstadoDeDiferencias = (typeof ESTADOS_DE_DIFERENCIAS)[number];

/** Por qué la tarjeta no prueba (`abstencion` o `sin_prueba`). */
export const MOTIVOS_DE_LA_TARJETA = [
  "repeat",
  "diseno",
  "menos_de_dos_grupos",
  "sin_grupos_comparables",
  "misma_pregunta",
  "fuera_de_prueba",
] as const;
export type MotivoDeLaTarjeta = (typeof MOTIVOS_DE_LA_TARJETA)[number];

export const PROTECCIONES = ["aviso", "estricta"] as const;
export type ProteccionDeDiferencias = (typeof PROTECCIONES)[number];

export const ESTADOS_DE_CELDA = ["publicable", "base_insuficiente", "suprimida"] as const;
export type EstadoDeCelda = (typeof ESTADOS_DE_CELDA)[number];

export const VEREDICTOS = ["marcada", "fragil", "bajo_umbral", "no_significativa", "no_comparable", "fuera_de_familia"] as const;
export type Veredicto = (typeof VEREDICTOS)[number];

export const DIRECCIONES = ["mayor", "menor"] as const;
export type Direccion = (typeof DIRECCIONES)[number];

/** Flechas de la lámina: llena si está marcada, de contorno si es frágil. */
export const MARCAS = ["▲", "▼", "△", "▽"] as const;
export type Marca = (typeof MARCAS)[number];

export const MOTIVOS_DE_GRUPO = [
  "base",
  "conglomerados",
  "extremo",
  "sin_casos",
  "no_cuadra",
  "fuera_de_familia",
  "suprimida",
  "base_insuficiente",
] as const;
export type MotivoDeGrupo = (typeof MOTIVOS_DE_GRUPO)[number];

export const MOTIVOS_DE_OMISION = ["propia_pregunta", "tope", "no_sirve", "excluida"] as const;
export type MotivoDeOmision = (typeof MOTIVOS_DE_OMISION)[number];

export const PRUEBAS = ["z", "rao_scott"] as const;
export const CORRECCIONES = ["bonferroni_fila", "bh_informe"] as const;
export const FRAGILES = ["contorno", "ocultar"] as const;
export const ORIGENES_DE_REGLA = ["estudio", "propuesta"] as const;

// --- Cuerpo ----------------------------------------------------------------------------------------

export type PedidoDeDiferencias = {
  /** Pregunta de la opción pulsada. */
  variable: string;
  /** Código de la opción: se cruza por código, nunca por rótulo. */
  codigo: string | number;
  /** Pregunta de respuesta única cuyas categorías son los grupos, o `POR_TOTAL`. */
  por: string;
  /** Código de otra respuesta de la misma pregunta ("Con otra respuesta"); solo con `por` distinto de `POR_TOTAL`. */
  otra?: string | number | null;
  /** Hasta dos filtros de la escena o en vivo. */
  corte?: readonly Filtro[];
  /** Bloque (o gráfico propio de un recorrido) donde se pulsó la opción: da la base y los filtros fijos. */
  bloque?: string | null;
  /** Base, si no se manda `bloque`. */
  base_datos?: string | null;
};

/** El cuerpo tal como viaja: solo lo que el pedido trae, sin campos vacíos. */
export function cuerpoDeDiferencias(pedido: PedidoDeDiferencias): Record<string, unknown> {
  const cuerpo: Record<string, unknown> = {
    variable: pedido.variable,
    codigo: pedido.codigo,
    por: pedido.por,
  };
  if (pedido.otra !== undefined && pedido.otra !== null && pedido.otra !== "") cuerpo.otra = pedido.otra;
  if (pedido.corte !== undefined && pedido.corte.length) {
    cuerpo.corte = pedido.corte.map((f) => ({ variable: f.variable, codigo: f.codigo }));
  }
  if (pedido.bloque) cuerpo.bloque = pedido.bloque;
  if (pedido.base_datos) cuerpo.base_datos = pedido.base_datos;
  return cuerpo;
}

// --- Respuesta -------------------------------------------------------------------------------------

export type TotalDeDiferencias = {
  /** Proporción de 0 a 1; `null` si el motor no la dio. */
  valor: number | null;
  base: number | null;
  estado: EstadoDeCelda | null;
  /** Solo en modo `otra`. */
  valor_otra: number | null;
};

export type GrupoDeDiferencias = {
  codigo: string | null;
  etiqueta: string | null;
  base: number | null;
  valor: number | null;
  estado_celda: EstadoDeCelda | null;
  /** Solo en modo `otra`. */
  valor_otra: number | null;
  resto: number | null;
  /** `valor` menos `resto`, en proporción (por 100 son puntos). */
  diferencia: number | null;
  p: number | null;
  p_ajustado: number | null;
  veredicto: Veredicto | null;
  direccion: Direccion | null;
  /** La flecha que se dibuja; `null` sin marca. */
  marca: Marca | null;
  motivo: MotivoDeGrupo | null;
  motivo_texto: string | null;
};

export type AvisoDeDiferencias = {
  codigo: string;
  mensaje: string;
  /** El resto de los campos del aviso (variables, grupos, códigos, casos), tal como llegan. */
  datos: Record<string, unknown>;
};

export type OmisionDeDiferencias = {
  por: string | null;
  motivo: MotivoDeOmision | null;
  mensaje: string;
};

export type ReglaDeDiferencias = {
  version: number | null;
  prueba: (typeof PRUEBAS)[number] | null;
  correccion: (typeof CORRECCIONES)[number] | null;
  alfa: number | null;
  umbral_puntos: number | null;
  base_minima: number | null;
  conglomerados_minimos: number | null;
  conglomerado: string | null;
  estrato: string | null;
  fragiles: (typeof FRAGILES)[number] | null;
  tendencia: boolean | null;
  incluir_ns: boolean | null;
  max_letras: number | null;
  origen: (typeof ORIGENES_DE_REGLA)[number] | null;
};

/** Lo que una parte de "Con el total" comparte con una respuesta de `por`. */
export type CuerpoDeTarjeta = {
  estado: EstadoDeDiferencias;
  variable: string | null;
  codigo: string | null;
  etiqueta: string | null;
  otra: string | null;
  etiqueta_otra: string | null;
  por: string | null;
  etiqueta_por: string | null;
  corte: Filtro[];
  total: TotalDeDiferencias;
  grupos: GrupoDeDiferencias[];
  partes: CuerpoDeTarjeta[];
  omitidos: OmisionDeDiferencias[];
  nota: string[];
  motivo: MotivoDeLaTarjeta | null;
  avisos: AvisoDeDiferencias[];
};

/** Una parte de "Con el total": una por filtro declarado, con la forma de una respuesta `por`. */
export type ParteDeDiferencias = CuerpoDeTarjeta;

export type RespuestaDeDiferencias = CuerpoDeTarjeta & {
  modo: ModoDeDiferencias;
  ponderado: boolean | null;
  proteccion: ProteccionDeDiferencias | null;
  regla: ReglaDeDiferencias;
  base_datos: string | null;
  /** Valores fuera de una lista cerrada que el normalizador no pudo tipar: uno por línea, en llano. */
  anomalias: string[];
};

// --- Errores ---------------------------------------------------------------------------------------

/**
 * Rechazo del motor sobre la tarjeta: `E_TABLERO_DIFERENCIAS` (pedido mal armado o sin base para
 * calcularlo) o `E_TABLERO_CORTE` (más de dos preguntas entre filtros y grupo). Sigue siendo un
 * `ApiError` con su código; `handle()` descarta `details`, que aquí se conservan en `detalles`.
 */
export class ErrorDeDiferencias extends ApiError {
  readonly estado: number;
  readonly detalles: Record<string, unknown>;
  constructor(codigo: string, mensaje: string, estado: number, detalles: Record<string, unknown>) {
    super(codigo, mensaje);
    this.name = "ErrorDeDiferencias";
    this.estado = estado;
    this.detalles = detalles;
  }
}

/** La respuesta trae un `modo`, un `estado` o una `proteccion` que el cliente no conoce: no se puede dibujar. */
export class ErrorDeRespuestaDeDiferencias extends Error {
  constructor(mensaje: string) {
    super(mensaje);
    this.name = "ErrorDeRespuestaDeDiferencias";
  }
}

// --- Normalizador ----------------------------------------------------------------------------------

type Anomalias = string[];

function esObjeto(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/** R serializa un escalar como arreglo de un elemento. */
function desenvolver(x: unknown): unknown {
  return Array.isArray(x) && x.length === 1 ? x[0] : x;
}

function esFalta(x: unknown): boolean {
  return x === null || x === undefined || x === "NA";
}

function numero(x: unknown): number | null {
  const v = desenvolver(x);
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

function logico(x: unknown): boolean | null {
  const v = desenvolver(x);
  return typeof v === "boolean" ? v : null;
}

/** Texto que puede faltar: `null`, ausente y la cadena "NA" quedan en `null`. */
function textoONull(x: unknown): string | null {
  const v = desenvolver(x);
  if (esFalta(v)) return null;
  return typeof v === "string" && v !== "" ? v : null;
}

/** Códigos y rótulos se conservan tal cual: un "NA" que llega como categoría no se descarta. */
function codigoONull(x: unknown): string | null {
  const v = desenvolver(x);
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v;
  if (typeof v === "number" && Number.isFinite(v)) return String(v);
  return null;
}

function textoLleno(x: unknown): string {
  const v = desenvolver(x);
  return typeof v === "string" ? v : "";
}

/** Lista que R puede dar como `[]`, como `{}` (lista vacía con nombres), como un solo elemento o ausente. */
function lista(x: unknown): unknown[] {
  if (x === null || x === undefined) return [];
  if (Array.isArray(x)) return x;
  if (esObjeto(x)) return Object.keys(x).length === 0 ? [] : [x];
  return [x];
}

function lineas(x: unknown): string[] {
  return lista(x).filter((l): l is string => typeof l === "string");
}

/** Un valor de una lista cerrada; uno desconocido queda en `null` y se anota. */
function enumerado<T extends string>(x: unknown, validos: readonly T[], donde: string, anomalias: Anomalias): T | null {
  const v = desenvolver(x);
  if (esFalta(v)) return null;
  if (typeof v === "string" && (validos as readonly string[]).includes(v)) return v as T;
  anomalias.push(`${donde}: valor desconocido ${JSON.stringify(v)}`);
  return null;
}

/** Como `enumerado`, pero un valor desconocido o ausente hace fallar: de él depende cómo se dibuja la tarjeta. */
function enumeradoObligatorio<T extends string>(x: unknown, validos: readonly T[], donde: string): T {
  const v = desenvolver(x);
  if (typeof v === "string" && (validos as readonly string[]).includes(v)) return v as T;
  throw new ErrorDeRespuestaDeDiferencias(
    `La respuesta de diferencias trae ${donde} ${JSON.stringify(v ?? null)}; se esperaba uno de: ${validos.join(", ")}.`,
  );
}

function normalizarFiltros(x: unknown, donde: string, anomalias: Anomalias): Filtro[] {
  const salida: Filtro[] = [];
  for (const f of lista(x)) {
    const variable = esObjeto(f) ? textoONull(f.variable) : null;
    const codigo = esObjeto(f) ? codigoONull(f.codigo) : null;
    if (variable === null || codigo === null) {
      anomalias.push(`${donde}: filtro sin variable o sin código`);
      continue;
    }
    salida.push({ variable, codigo });
  }
  return salida;
}

function normalizarTotal(x: unknown, donde: string, anomalias: Anomalias): TotalDeDiferencias {
  const t = esObjeto(x) ? x : {};
  return {
    valor: numero(t.valor),
    base: numero(t.base),
    estado: enumerado(t.estado, ESTADOS_DE_CELDA, `${donde}.estado`, anomalias),
    valor_otra: numero(t.valor_otra),
  };
}

function normalizarGrupo(x: unknown, donde: string, anomalias: Anomalias): GrupoDeDiferencias {
  const g = esObjeto(x) ? x : {};
  const codigo = codigoONull(g.codigo);
  const aqui = `${donde}[${codigo ?? "?"}]`;
  if (codigo === null) anomalias.push(`${donde}: grupo sin código`);
  return {
    codigo,
    etiqueta: codigoONull(g.etiqueta),
    base: numero(g.base),
    valor: numero(g.valor),
    estado_celda: enumerado(g.estado_celda, ESTADOS_DE_CELDA, `${aqui}.estado_celda`, anomalias),
    valor_otra: numero(g.valor_otra),
    resto: numero(g.resto),
    diferencia: numero(g.diferencia),
    p: numero(g.p),
    p_ajustado: numero(g.p_ajustado),
    veredicto: enumerado(g.veredicto, VEREDICTOS, `${aqui}.veredicto`, anomalias),
    direccion: enumerado(g.direccion, DIRECCIONES, `${aqui}.direccion`, anomalias),
    marca: enumerado(g.marca, MARCAS, `${aqui}.marca`, anomalias),
    motivo: enumerado(g.motivo, MOTIVOS_DE_GRUPO, `${aqui}.motivo`, anomalias),
    motivo_texto: textoONull(g.motivo_texto),
  };
}

function normalizarAviso(x: unknown): AvisoDeDiferencias | null {
  if (!esObjeto(x)) return null;
  const { codigo, mensaje, ...datos } = x;
  return { codigo: textoLleno(codigo), mensaje: textoLleno(mensaje), datos };
}

function normalizarOmision(x: unknown, donde: string, anomalias: Anomalias): OmisionDeDiferencias {
  const o = esObjeto(x) ? x : {};
  return {
    por: textoONull(o.por),
    motivo: enumerado(o.motivo, MOTIVOS_DE_OMISION, `${donde}.motivo`, anomalias),
    mensaje: textoLleno(o.mensaje),
  };
}

function normalizarRegla(x: unknown, anomalias: Anomalias): ReglaDeDiferencias {
  const r = esObjeto(x) ? x : {};
  return {
    version: numero(r.version),
    prueba: enumerado(r.prueba, PRUEBAS, "regla.prueba", anomalias),
    correccion: enumerado(r.correccion, CORRECCIONES, "regla.correccion", anomalias),
    alfa: numero(r.alfa),
    umbral_puntos: numero(r.umbral_puntos),
    base_minima: numero(r.base_minima),
    conglomerados_minimos: numero(r.conglomerados_minimos),
    conglomerado: textoONull(r.conglomerado),
    estrato: textoONull(r.estrato),
    fragiles: enumerado(r.fragiles, FRAGILES, "regla.fragiles", anomalias),
    tendencia: logico(r.tendencia),
    incluir_ns: logico(r.incluir_ns),
    max_letras: numero(r.max_letras),
    origen: enumerado(r.origen, ORIGENES_DE_REGLA, "regla.origen", anomalias),
  };
}

function normalizarCuerpo(x: unknown, donde: string, anomalias: Anomalias): CuerpoDeTarjeta {
  const c = esObjeto(x) ? x : {};
  return {
    estado: enumeradoObligatorio(c.estado, ESTADOS_DE_DIFERENCIAS, `${donde}.estado`),
    variable: textoONull(c.variable),
    codigo: codigoONull(c.codigo),
    etiqueta: codigoONull(c.etiqueta),
    otra: codigoONull(c.otra),
    etiqueta_otra: codigoONull(c.etiqueta_otra),
    por: textoONull(c.por),
    etiqueta_por: textoONull(c.etiqueta_por),
    corte: normalizarFiltros(c.corte, `${donde}.corte`, anomalias),
    total: normalizarTotal(c.total, `${donde}.total`, anomalias),
    grupos: lista(c.grupos).map((g) => normalizarGrupo(g, `${donde}.grupos`, anomalias)),
    partes: lista(c.partes).map((p, i) => normalizarCuerpo(p, `${donde}.partes[${i}]`, anomalias)),
    omitidos: lista(c.omitidos).map((o) => normalizarOmision(o, `${donde}.omitidos`, anomalias)),
    nota: lineas(c.nota),
    motivo: enumerado(c.motivo, MOTIVOS_DE_LA_TARJETA, `${donde}.motivo`, anomalias),
    avisos: lista(c.avisos).flatMap((a) => {
      const aviso = normalizarAviso(a);
      return aviso ? [aviso] : [];
    }),
  };
}

/**
 * Cuerpo de la respuesta de `POST /diferencias` ya tipado.
 * @throws {ErrorDeRespuestaDeDiferencias} si `modo`, `estado` o `proteccion` no son de la lista cerrada.
 */
export function normalizarRespuestaDeDiferencias(body: unknown): RespuestaDeDiferencias {
  const r = esObjeto(body) ? body : {};
  const anomalias: Anomalias = [];
  const cuerpo = normalizarCuerpo(r, "respuesta", anomalias);
  const proteccion = desenvolver(r.proteccion);
  return {
    ...cuerpo,
    modo: enumeradoObligatorio(r.modo, MODOS_DE_DIFERENCIAS, "modo"),
    ponderado: logico(r.ponderado),
    proteccion: esFalta(proteccion) ? null : enumeradoObligatorio(proteccion, PROTECCIONES, "proteccion"),
    regla: normalizarRegla(r.regla, anomalias),
    base_datos: textoONull(r.base_datos),
    anomalias,
  };
}

// --- Llamada ---------------------------------------------------------------------------------------

/** Como `handle()`, pero un rechazo de la tarjeta conserva su estado y su `details`. */
async function manejar(res: Response): Promise<unknown> {
  if (!res.ok) {
    const raw = await res.clone().text().catch(() => "");
    let body: unknown = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }
    const error = esObjeto(body) && esObjeto(body.error) ? body.error : null;
    const codigo = error ? textoLleno(error.code) : "";
    const deBase = errorDeBaseDe(body);
    const deLaTarjeta = error !== null && CODIGOS_DE_LA_TARJETA.includes(codigo);
    if (deBase || deLaTarjeta) {
      // La sesión se atiende como en cualquier otra ruta; aquí solo interesa el detalle.
      await handle<unknown>(res.clone()).catch(() => undefined);
      if (deBase) throw deBase;
      const detalles = error && esObjeto(error.details) ? error.details : {};
      throw new ErrorDeDiferencias(codigo, error ? textoLleno(error.message) : "", res.status, detalles);
    }
  }
  return handle<unknown>(res);
}

/**
 * Pide la tarjeta de diferencias de una opción. Acepta una señal para cancelar el pedido cuando el lector
 * pulsa otra opción antes de que llegue la respuesta.
 * @throws {ErrorDeDiferencias} `E_TABLERO_DIFERENCIAS` o `E_TABLERO_CORTE`.
 * @throws {ErrorDeRespuestaDeDiferencias} respuesta con un modo, un estado o una protección desconocidos.
 */
export async function apiTableroDiferencias(
  pedido: PedidoDeDiferencias,
  opciones: { signal?: AbortSignal } = {},
): Promise<RespuestaDeDiferencias> {
  const res = await apiFetch(RUTA, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpoDeDiferencias(pedido)),
    ...(opciones.signal ? { signal: opciones.signal } : {}),
  });
  return normalizarRespuestaDeDiferencias(await manejar(res));
}
