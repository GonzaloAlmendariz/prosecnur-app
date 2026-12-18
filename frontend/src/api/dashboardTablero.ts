// dashboardTablero.ts — cliente de las rutas del tablero nuevo del Dashboard
// (ADR 0151; `api/R/router_dashboard_tablero.R`).
//
//   GET  /api/dashboard/tablero                  documento con su revisión
//   PUT  /api/dashboard/tablero                  {documento, expected_revision}; 409 E_TABLERO_REVISION
//   POST /api/dashboard/tablero/resolver         {bloques?, consultas?, corte?}
//   GET  /api/dashboard/tablero/fuente           base, casos, peso y variables
//   GET  /api/dashboard/tablero/paquete/resumen  qué tendría el paquete, sin armarlo
//   POST /api/dashboard/tablero/paquete          lanza el job; el progreso se lee en /api/jobs/<job_id>
//   POST /api/dashboard/tablero/plantilla        {clave}: el documento armado, sin guardarlo (etapa E1)
//   GET  /api/dashboard/tablero/plantillas       plantillas que aplican, con páginas y bloques (etapa E4)
//   GET  /api/dashboard/tablero/imagen/<id>      bytes de un logo del tablero; acepta ?sid= para <img src>
//   POST /api/dashboard/tablero/imagen           {nombre, datos}: registra un PNG o JPEG en el proyecto
//   GET  /api/dashboard/tablero/imagenes         imágenes registradas que siguen en el proyecto
//   GET  /api/dashboard/tablero/geo?nivel=       áreas del mapa y emparejamiento del territorio (etapa E6)
//   GET  /api/dashboard/tablero/recorridos/revision  avisos de cada paso de los recorridos contra la base (etapa E7)
//   GET  /api/dashboard/tablero/equivalencias?base_datos=&variable=  la misma pregunta en otras bases (sección 15.5)
//   GET  /api/dashboard/tablero/publicados       paquetes armados en la sesión (sección 14.4)
//   POST /api/dashboard/tablero/mapa/grupos      {bloque, comparar, corte?, grupos?}: el mapa de un bloque por cada grupo de una pregunta
//
// Varias bases (contrato E3, sección 15): `GET /tablero` dice además la base con que calcula el documento,
// `/fuente` acepta `?bases=` y `/geo` `?base_datos=`. Los errores `E_TABLERO_BASE*` traen su motivo en
// `details`, que `handle()` descarta: aquí se leen y se lanzan como `ErrorDeBase`.
//
// No se reexporta desde el barrel `client.ts`. Los normalizadores viven en
// `features/dashboard/tablero/modelo/normalizar.ts` porque el visor publicado no
// puede importar `src/api`; ese módulo es puro y no importa nada de la app, así
// que no forma ciclo con `api-client`.

import { ApiError, apiFetch, apiPath, getSession, handle, headers } from "./core";
import {
  ErrorDeTablero,
  normalizarEquivalencias,
  normalizarFuente,
  normalizarPaqueteLanzado,
  normalizarPublicados,
  normalizarTableroLeido,
  normalizarRespuestaResolver,
  normalizarResultado,
  normalizarResumenDelPaquete,
  normalizarTablero,
} from "../features/dashboard/tablero/modelo/normalizar";
import type {
  Consulta,
  EquivalenciasDePregunta,
  Filtro,
  FuenteDelTablero,
  ListaDePublicados,
  TableroLeido,
  PaqueteLanzado,
  RespuestaResolver,
  ResumenDelPaquete,
  FormatoDelPaquete,
  Resultado,
  Tablero,
} from "../features/dashboard/tablero/modelo/tipos";
import { tableroParaR } from "../features/dashboard/tablero/modelo/escenas";
import { normalizarGeo, type GeoDelTablero } from "../features/dashboard/tablero/modelo/geo";
import type { NivelTerritorio } from "../features/dashboard/tablero/modelo/tipos";
import {
  normalizarRevisionDeRecorridos,
  type RevisionDeRecorridos,
} from "../features/dashboard/tablero/modelo/revisionDeRecorridos";

const RUTA = "/api/dashboard/tablero";

export { ErrorDeTablero };

export const E_TABLERO_REVISION = "E_TABLERO_REVISION";

/**
 * El tablero cambió desde que se abrió: otra escritura subió la revisión. Lleva
 * la revisión vigente para que el editor ofrezca volver a cargar. Sigue siendo
 * un `ApiError` con `code = "E_TABLERO_REVISION"`.
 */
export class ConflictoDeRevision extends ApiError {
  readonly current_revision: number;
  readonly expected_revision: number | null;
  constructor(mensaje: string, current_revision: number, expected_revision: number | null) {
    super(E_TABLERO_REVISION, mensaje);
    this.name = "ConflictoDeRevision";
    this.current_revision = current_revision;
    this.expected_revision = expected_revision;
  }
}

function esObjeto(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

function entero(x: unknown): number | null {
  const v = Array.isArray(x) && x.length === 1 ? x[0] : x;
  return typeof v === "number" && Number.isInteger(v) ? v : null;
}

/**
 * Lo que puede lanzar `apiTableroGuardar`:
 * - `ErrorDeTablero`: el documento no cumple el modelo; se lanza antes de la red;
 * - `ConflictoDeRevision`: otra escritura subió la revisión (es también un `ApiError`);
 * - `ApiError`: cualquier otro rechazo del backend.
 * El store atrapa las tres; `esErrorAlGuardar` las distingue de un fallo de red.
 */
export type ErrorAlGuardar = ErrorDeTablero | ConflictoDeRevision | ApiError;

export function esErrorAlGuardar(e: unknown): e is ErrorAlGuardar {
  return e instanceof ErrorDeTablero || e instanceof ApiError;
}

/**
 * Lee el 409 de revisión. `handle()` descarta `details`, así que el cuerpo se lee
 * de una copia; otra copia pasa igual por `handle()`, que atiende la
 * cabecera `X-Pulso-Session` y la sesión perdida como en cualquier otra ruta.
 */
async function conflictoDe(res: Response): Promise<ConflictoDeRevision | null> {
  if (res.status !== 409) return null;
  const raw = await res.clone().text().catch(() => "");
  // Sobre otra copia, para que un 409 que no es de revisión siga entero por `handle()`.
  // Lanza siempre en un 409; aquí solo interesa lo que hace con la sesión.
  await handle<unknown>(res.clone()).catch(() => undefined);
  let body: unknown = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    body = null;
  }
  const error = esObjeto(body) && esObjeto(body.error) ? body.error : null;
  if (!error || error.code !== E_TABLERO_REVISION) return null;
  const details = esObjeto(error.details) ? error.details : {};
  const vigente = entero(details.current_revision);
  if (vigente === null) return null;
  const mensaje = typeof error.message === "string" && error.message.trim()
    ? error.message
    : "El tablero cambió desde que lo abriste. Vuelve a cargarlo antes de guardar.";
  return new ConflictoDeRevision(mensaje, vigente, entero(details.expected_revision));
}

function documentoDe(body: unknown): Tablero {
  return normalizarTableroLeido(body).documento;
}

export const E_TABLERO_BASE = "E_TABLERO_BASE";
export const E_TABLERO_BASE_SIN_FIJAR = "E_TABLERO_BASE_SIN_FIJAR";
export const E_TABLERO_COMPARAR_BASES = "E_TABLERO_COMPARAR_BASES";
const CODIGOS_DE_BASE: readonly string[] = [E_TABLERO_BASE, E_TABLERO_BASE_SIN_FIJAR, E_TABLERO_COMPARAR_BASES];

/**
 * Un error del motor sobre las bases del tablero (contrato E3, 15.4, 15.5 y 15.7). `motivo` es `no_existe`,
 * `cruce_fuera_de_la_activa`, `listas_distintas` o `sin_lista`; `detalles` trae las bases que nombra. Sigue
 * siendo un `ApiError` con su código; quien lo muestra lo dice en llano (`causaDeError.ts`).
 */
export class ErrorDeBase extends ApiError {
  readonly motivo: string | null;
  readonly detalles: Record<string, unknown>;
  constructor(codigo: string, mensaje: string, motivo: string | null, detalles: Record<string, unknown>) {
    super(codigo, mensaje);
    this.name = "ErrorDeBase";
    this.motivo = motivo;
    this.detalles = detalles;
  }
}

/** Arma el `ErrorDeBase` de un cuerpo de error `{error: {code, message, details}}`, o `null` si no es de bases. */
export function errorDeBaseDe(body: unknown): ErrorDeBase | null {
  const error = esObjeto(body) && esObjeto(body.error) ? body.error : null;
  const codigo = error ? texto(error.code) : "";
  if (!error || !CODIGOS_DE_BASE.includes(codigo)) return null;
  const detalles = esObjeto(error.details) ? error.details : {};
  return new ErrorDeBase(codigo, texto(error.message), texto(detalles.motivo) || null, detalles);
}

/** Como `handle()`, pero un error de bases conserva su motivo. */
async function manejar(res: Response): Promise<unknown> {
  if (!res.ok) {
    const raw = await res.clone().text().catch(() => "");
    let body: unknown = null;
    try {
      body = raw ? JSON.parse(raw) : null;
    } catch {
      body = null;
    }
    const deBase = errorDeBaseDe(body);
    if (deBase) {
      // La sesión se atiende como en cualquier otra ruta; aquí solo interesa el detalle.
      await handle<unknown>(res.clone()).catch(() => undefined);
      throw deBase;
    }
  }
  return handle<unknown>(res);
}

/** Documento del tablero con su revisión. No escribe ni marca el proyecto. */
export async function apiTableroLeer(): Promise<Tablero> {
  return (await apiTableroLeerConBase()).documento;
}

/**
 * El documento y el estado de su base (15.2): la base con que calcula, si el estudio tiene varias y el
 * tablero no fijó la suya, y las bases que nombra y el estudio ya no tiene.
 */
export async function apiTableroLeerConBase(): Promise<TableroLeido> {
  return normalizarTableroLeido(await handle<unknown>(await apiFetch(RUTA, { headers: headers() })));
}

/**
 * Guarda el documento. Se valida aquí con las reglas de R antes de mandarlo (un
 * `ErrorDeTablero` no llega a la red). Con una revisión vieja lanza
 * `ConflictoDeRevision`. Devuelve el documento guardado, con la revisión nueva.
 * @throws {ErrorAlGuardar}
 */
/**
 * El documento como viaja a R. La regla de las cifras (sección 11 del contrato E3) solo
 * se escribe cuando no es la de partida: ausente vale `aviso` y sin casos, y así un
 * motor anterior a esos campos sigue aceptando el documento.
 */
export function documentoParaR(t: Tablero): Record<string, unknown> {
  // Cada paso viaja como la escena que guarda el motor (`modelo/escenas.ts`).
  const { proteccion, mostrar_casos, ...resto } = tableroParaR(t);
  return {
    ...resto,
    ...(proteccion !== "aviso" ? { proteccion } : {}),
    ...(mostrar_casos ? { mostrar_casos } : {}),
  };
}

export async function apiTableroGuardar(documento: Tablero, expectedRevision: number): Promise<Tablero> {
  const limpio = documentoParaR(normalizarTablero(documento));
  const res = await apiFetch(RUTA, {
    method: "PUT",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify({ documento: limpio, expected_revision: expectedRevision }),
  });
  const conflicto = await conflictoDe(res);
  if (conflicto) throw conflicto;
  return documentoDe(await handle<unknown>(res));
}

export type PedidoResolver = {
  /** Ids de bloques del documento guardado (con caché en R y solo con filtros declarados). */
  bloques?: readonly string[];
  /** Consultas sueltas del editor, por id (bloques aún sin guardar; sin caché). */
  consultas?: Readonly<Record<string, Consulta>>;
  /** Hasta dos filtros. */
  corte?: readonly Filtro[];
  /** La Ficha técnica de un bloque sin guardar (contrato E4, 10.1): la respuesta trae `ficha`. */
  ficha?: boolean;
  /** Base de la ficha sin guardar (15.4); sin ella, la predeterminada. */
  base_datos?: string | null;
  /** Un bloque que falla no rompe el pedido: la respuesta trae su causa en `errores` (15.4). */
  errores_por_bloque?: boolean;
};

/**
 * Resuelve bloques guardados y consultas sueltas. Sin `bloques` ni `consultas`,
 * R resuelve todos los bloques del documento guardado. Con `signal`, quien pide puede cancelar el pedido
 * cuando ya no espera su respuesta (el motor atiende de a uno y lo reemplazado haría cola).
 */
export async function apiTableroResolver(pedido: PedidoResolver = {}, opciones: { signal?: AbortSignal } = {}): Promise<RespuestaResolver> {
  const cuerpo: Record<string, unknown> = {};
  if (pedido.bloques !== undefined) cuerpo.bloques = [...pedido.bloques];
  if (pedido.consultas !== undefined && Object.keys(pedido.consultas).length) cuerpo.consultas = pedido.consultas;
  if (pedido.corte !== undefined && pedido.corte.length) cuerpo.corte = [...pedido.corte];
  if (pedido.ficha) cuerpo.ficha = true;
  if (pedido.base_datos) cuerpo.base_datos = pedido.base_datos;
  if (pedido.errores_por_bloque) cuerpo.errores_por_bloque = true;
  return normalizarRespuestaResolver(
    await manejar(
      await apiFetch(`${RUTA}/resolver`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify(cuerpo),
        ...(opciones.signal ? { signal: opciones.signal } : {}),
      }),
    ),
  );
}

/**
 * Claves de plantilla que el motor sabe armar (contrato E4, §10.2), en su orden fijo.
 * Cuáles aplican a un estudio lo dice `apiTableroPlantillas`.
 */
export const PLANTILLAS_TABLERO = ["panorama", "preguntas", "comparaciones", "perfil", "blanco"] as const;
export type ClavePlantilla = (typeof PLANTILLAS_TABLERO)[number];

/**
 * Plantillas que se ofrecen cuando el motor no lista las suyas (ruta ausente o fallo de
 * la lista): las de la etapa E1, que todo motor arma.
 */
export const PLANTILLAS_DE_PARTIDA: readonly ClavePlantilla[] = ["panorama", "blanco"];

export function esClavePlantilla(x: unknown): x is ClavePlantilla {
  return typeof x === "string" && (PLANTILLAS_TABLERO as readonly string[]).includes(x);
}

/** Una plantilla que aplica al estudio, con lo que armaría. */
export type PlantillaListada = {
  clave: ClavePlantilla;
  nombre: string;
  descripcion: string;
  paginas: number | null;
  bloques: number | null;
};

/** Lista de plantillas del estudio y la causa de las que no aplican. */
export type ListaDePlantillas = {
  plantillas: PlantillaListada[];
  /** `plantilla_no_aplica` lleva `clave`; los demás avisos, solo mensaje. */
  avisos: { codigo: string; clave: ClavePlantilla | null; mensaje: string }[];
};

function texto(x: unknown): string {
  const v = Array.isArray(x) && x.length === 1 ? x[0] : x;
  return typeof v === "string" ? v : "";
}

function conteo(x: unknown): number | null {
  const v = entero(x);
  return v !== null && v >= 0 ? v : null;
}

/**
 * Normaliza la respuesta de `GET .../plantillas`. Descarta claves que el cliente no
 * conoce y repetidas, y conserva el orden del motor. Un conteo ausente o negativo
 * queda en `null` (la pantalla lo calcula del armado).
 */
export function normalizarListaDePlantillas(body: unknown): ListaDePlantillas {
  const crudas = esObjeto(body) && Array.isArray(body.plantillas) ? body.plantillas : [];
  const vistas = new Set<ClavePlantilla>();
  const plantillas = crudas.flatMap((p): PlantillaListada[] => {
    if (!esObjeto(p)) return [];
    const clave = texto(p.clave);
    if (!esClavePlantilla(clave) || vistas.has(clave)) return [];
    vistas.add(clave);
    return [{ clave, nombre: texto(p.nombre), descripcion: texto(p.descripcion), paginas: conteo(p.paginas), bloques: conteo(p.bloques) }];
  });
  const crudos = esObjeto(body) && Array.isArray(body.avisos) ? body.avisos : [];
  const avisos = crudos.flatMap((a) => {
    if (!esObjeto(a)) return [];
    const mensaje = texto(a.mensaje).trim();
    if (!mensaje) return [];
    const clave = texto(a.clave);
    return [{ codigo: texto(a.codigo) || "aviso", clave: esClavePlantilla(clave) ? clave : null, mensaje }];
  });
  return { plantillas, avisos };
}

/**
 * Plantillas que aplican al estudio, en el orden fijo del motor, con cuántas páginas y
 * bloques armaría cada una. Lectura pura: no escribe ni marca el proyecto.
 */
export async function apiTableroPlantillas(): Promise<ListaDePlantillas> {
  return normalizarListaDePlantillas(await handle<unknown>(await apiFetch(`${RUTA}/plantillas`, { headers: headers() })));
}

/** Lo que devuelve una plantilla: el documento armado y los avisos de lo que no pudo armar. */
export type PlantillaArmada = {
  /** Con `revision` = la vigente de la sesión, que es la que se manda como `expected_revision`. */
  documento: Tablero;
  /** En lenguaje llano, para mostrar junto al tablero (`sin_barras`, `pocas_barras`, `sin_filtros`). */
  avisos: { codigo: string; mensaje: string }[];
};

/**
 * Arma un tablero con una plantilla, calculada en R con las preguntas del estudio.
 * No lo guarda ni marca el proyecto: quien llama lo guarda con `apiTableroGuardar`,
 * que es el acto del analista (ADR 0151 §4). Una clave desconocida es 400
 * `E_TABLERO_PLANTILLA`; un estudio sin base preparada, 409 `E_TABLERO_SIN_BASE`.
 */
export async function apiTableroPlantilla(clave: string): Promise<PlantillaArmada> {
  const body = await handle<unknown>(
    await apiFetch(`${RUTA}/plantilla`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ clave }),
    }),
  );
  const crudos = esObjeto(body) && Array.isArray(body.avisos) ? body.avisos : [];
  const avisos = crudos.flatMap((a) => {
    if (!esObjeto(a) || typeof a.mensaje !== "string" || !a.mensaje.trim()) return [];
    return [{ codigo: typeof a.codigo === "string" ? a.codigo : "aviso", mensaje: a.mensaje }];
  });
  return { documento: documentoDe(body), avisos };
}

export const E_TABLERO_SIN_BASE = "E_TABLERO_SIN_BASE";

/**
 * Base que usa el tablero y variables que ofrece, con sus categorías de filtro. Con `bases`, `por_base`
 * trae la fuente de cada una de esas; sin pedirlas, las que usa el documento más la predeterminada (15.3).
 */
export async function apiTableroFuente(bases?: readonly string[], filtro?: readonly Filtro[]): Promise<FuenteDelTablero> {
  const partes = [bases?.length ? `bases=${bases.map(encodeURIComponent).join(",")}` : "", parametroDeFiltro(filtro ?? [])].filter(Boolean);
  const qs = partes.length ? `?${partes.join("&")}` : "";
  return normalizarFuente(await manejar(await apiFetch(`${RUTA}/fuente${qs}`, { headers: headers() })));
}

/**
 * `filtro=<variable>:<codigo>[,<variable>:<codigo>]` de `GET /fuente` (contrato comparar-guardar-publicar, 6): la misma
 * gramática que el filtro de la dirección. Con él, `n` de cada categoría cuenta los casos con ese corte. Vacío sin filtro,
 * así la llamada de siempre no cambia.
 */
export function parametroDeFiltro(filtro: readonly Filtro[]): string {
  return filtro.length ? `filtro=${filtro.map((f) => encodeURIComponent(`${f.variable}:${f.codigo}`)).join(",")}` : "";
}

/**
 * La misma pregunta en las otras bases del estudio, según las filas confirmadas de la matriz de
 * equivalencias (15.5). Solo sugiere: el documento guarda lo que el analista elige. Lectura pura.
 */
export async function apiTableroEquivalencias(variable: string, baseDatos?: string | null): Promise<EquivalenciasDePregunta> {
  const qs = new URLSearchParams({ variable });
  if (baseDatos) qs.set("base_datos", baseDatos);
  return normalizarEquivalencias(await manejar(await apiFetch(`${RUTA}/equivalencias?${qs.toString()}`, { headers: headers() })));
}

/** Paquetes armados en esta sesión, del más reciente al más antiguo (14.4). Lectura pura. */
export async function apiTableroPublicados(): Promise<ListaDePublicados> {
  return normalizarPublicados(await handle<unknown>(await apiFetch(`${RUTA}/publicados`, { headers: headers() })));
}

/**
 * Avisos de cada paso de los recorridos guardados contra la base (contrato E7, 13.1): filtro sin
 * cifras, ancla u opción destacada huérfana, imagen que ya no está. Lectura pura.
 */
export async function apiTableroRecorridosRevision(): Promise<RevisionDeRecorridos> {
  return normalizarRevisionDeRecorridos(
    await handle<unknown>(await apiFetch(`${RUTA}/recorridos/revision`, { headers: headers() })),
  );
}

/** Lo que tendría el paquete (estados, peso y tiempo estimados), sin armarlo. */
export async function apiTableroPaqueteResumen(recorrido: string | null = null): Promise<ResumenDelPaquete> {
  const q = recorrido ? `?recorrido=${encodeURIComponent(recorrido)}` : "";
  return normalizarResumenDelPaquete(
    await manejar(await apiFetch(`${RUTA}/paquete/resumen${q}`, { headers: headers() })),
  );
}

/**
 * Lanza el armado del paquete: la carpeta comprimida (`zip`, el de siempre) o el archivo HTML único (`html`). Sin
 * `recorrido` es el dashboard, que no lleva recorridos; con él, ese recorrido solo, como entregable aparte. El
 * progreso y el resultado se leen con `apiJobStatus(job_id)`; el formato armado, con `normalizarResultadoDelPaquete`.
 * Con `html` y sin página de lectura instalada responde 409 `E_TABLERO_HTML_SIN_VISOR` antes de lanzar el trabajo.
 */
export async function apiTableroPaqueteLanzar(formato: FormatoDelPaquete = "zip", recorrido: string | null = null): Promise<PaqueteLanzado> {
  return normalizarPaqueteLanzado(
    await manejar(await apiFetch(`${RUTA}/paquete`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify(recorrido ? { formato, recorrido } : { formato }),
    })),
  );
}

/**
 * Dirección de una imagen del tablero (un logo de `identidad.logos`) para un `<img src>`
 * (contrato E4, 10.5). Lleva el `sid` en la dirección porque el navegador no manda
 * cabeceras propias al pedir una imagen.
 */
export function urlImagenTablero(id: string): string {
  const sid = getSession();
  const qs = sid ? `?sid=${encodeURIComponent(sid)}` : "";
  return apiPath(`${RUTA}/imagen/${encodeURIComponent(id)}${qs}`);
}

/** Dirección de cada logo del documento por su id, para el bloque Imagen. */
export function imagenesDelTablero(logos: readonly { id: string }[]): Record<string, string> {
  return Object.fromEntries(logos.map((l) => [l.id, urlImagenTablero(l.id)]));
}

/** Una imagen registrada en el proyecto. Lo que el motor no supo leer llega en `null`. */
export type ImagenDelTablero = {
  id: string;
  nombre: string;
  ancho: number | null;
  alto: number | null;
  bytes: number | null;
};

function imagenDe(x: unknown): ImagenDelTablero | null {
  if (!esObjeto(x)) return null;
  const id = texto(x.id);
  return id ? { id, nombre: texto(x.nombre), ancho: conteo(x.ancho), alto: conteo(x.alto), bytes: conteo(x.bytes) } : null;
}

/**
 * Imágenes registradas que siguen en el proyecto: un logo del documento que no está aquí perdió su archivo. Lectura
 * pura.
 */
export async function apiTableroImagenes(): Promise<ImagenDelTablero[]> {
  const body = await handle<unknown>(await apiFetch(`${RUTA}/imagenes`, { headers: headers() }));
  const crudas = esObjeto(body) && Array.isArray(body.imagenes) ? body.imagenes : [];
  return crudas.flatMap((x) => imagenDe(x) ?? []);
}

/**
 * Registra una imagen en el proyecto. `datos` es un data URI PNG o JPEG en base64. No toca el documento: quien llama
 * la suma a `identidad.logos`. Los mismos bytes devuelven el mismo id. Lo que el motor no acepta (peso, tipo,
 * medidas) es 422 `E_TABLERO_IMAGEN`.
 */
export async function apiTableroSubirImagen(nombre: string, datos: string): Promise<ImagenDelTablero> {
  const body = await handle<unknown>(
    await apiFetch(`${RUTA}/imagen`, {
      method: "POST",
      headers: headers({ "Content-Type": "application/json" }),
      body: JSON.stringify({ nombre, datos }),
    }),
  );
  const imagen = esObjeto(body) ? imagenDe(body.imagen) : null;
  if (!imagen) throw new ApiError("E_TABLERO_IMAGEN", "El motor no devolvió la imagen subida.");
  return imagen;
}

export const E_TABLERO_TERRITORIO = "E_TABLERO_TERRITORIO";

/**
 * El motor no puede armar el mapa (contrato E6, 12.1): `motivo` es `sin_territorio`,
 * `variable`, `codigo`, `ubigeo`, `sin_cartografia` o `nivel`, y `detalles` trae lo
 * que nombra (códigos o ubigeos). Sigue siendo un `ApiError` con su código.
 */
export class ErrorDeTerritorio extends ApiError {
  readonly motivo: string;
  readonly detalles: Record<string, unknown>;
  constructor(mensaje: string, motivo: string, detalles: Record<string, unknown>) {
    super(E_TABLERO_TERRITORIO, mensaje);
    this.name = "ErrorDeTerritorio";
    this.motivo = motivo;
    this.detalles = detalles;
  }
}

async function errorDeTerritorioDe(res: Response): Promise<ErrorDeTerritorio | null> {
  if (res.ok) return null;
  const raw = await res.clone().text().catch(() => "");
  let body: unknown = null;
  try {
    body = raw ? JSON.parse(raw) : null;
  } catch {
    body = null;
  }
  const error = esObjeto(body) && esObjeto(body.error) ? body.error : null;
  if (!error || error.code !== E_TABLERO_TERRITORIO) return null;
  // La sesión se atiende como en cualquier otra ruta; aquí solo interesa el detalle.
  await handle<unknown>(res.clone()).catch(() => undefined);
  const detalles = esObjeto(error.details) ? error.details : {};
  return new ErrorDeTerritorio(texto(error.message) || "El tablero no puede armar el mapa.", texto(detalles.motivo) || "otro", detalles);
}

/**
 * Áreas del mapa y emparejamiento de la pregunta territorial con el catálogo del INEI.
 * Sin `nivel` usa el declarado. Lectura pura. Si el motor no puede armar el mapa lanza
 * `ErrorDeTerritorio`.
 */
export async function apiTableroGeo(nivel?: NivelTerritorio, baseDatos?: string | null): Promise<GeoDelTablero> {
  const params = new URLSearchParams();
  if (nivel) params.set("nivel", nivel);
  // El territorio es por base (15.6): sin `base_datos` el motor usa la predeterminada.
  if (baseDatos) params.set("base_datos", baseDatos);
  const qs = params.toString() ? `?${params.toString()}` : "";
  const res = await apiFetch(`${RUTA}/geo${qs}`, { headers: headers() });
  const territorio = await errorDeTerritorioDe(res);
  if (territorio) throw territorio;
  return normalizarGeo(await handle<unknown>(res));
}

// --- Mapa comparado por una pregunta (`POST /mapa/grupos`) ---------------------------------------------

export type PedidoMapaPorGrupos = {
  /** Id de un mapa de una página del documento guardado. */
  bloque: string;
  /** Pregunta por la que se parte el mapa. */
  comparar: string;
  /** Filtro de la escena (hasta dos pares). */
  corte?: readonly Filtro[];
  /** Códigos de los grupos guardados en la entrada. */
  grupos?: readonly string[];
};

export type GrupoDelMapa = {
  codigo: string;
  etiqueta: string;
  /** Casos del grupo; `null` si el motor no lo dice. */
  n: number | null;
  corte: Filtro[];
  /** El resultado del mapa con el filtro del grupo (lleva `territorio`). */
  resultado: Resultado | null;
};

export type RespuestaMapaPorGrupos = {
  bloque: string;
  comparar: string;
  via: string | null;
  /** Por qué el bloque no se compara (`tipo` si no es un mapa). Con motivo o causa, `grupos` va vacío. */
  motivo: string | null;
  causa: string | null;
  elegidos: string[];
  sin_casos: string[];
  con_casos: number | null;
  grupos: GrupoDelMapa[];
};

/** R escribe una lista vacía como `[]` o `{}` y un NULL como `{}`: ambos son "nada". */
function listaDe(x: unknown): unknown[] {
  return Array.isArray(x) ? x : [];
}

function textoONuloDe(x: unknown): string | null {
  const t = texto(x).trim();
  return t ? t : null;
}

function cortesDe(x: unknown): Filtro[] {
  return listaDe(x).flatMap((f): Filtro[] => {
    if (!esObjeto(f)) return [];
    const variable = textoONuloDe(f.variable);
    const codigo = textoONuloDe(f.codigo);
    return variable !== null && codigo !== null ? [{ variable, codigo }] : [];
  });
}

/**
 * Normaliza la respuesta de `/mapa/grupos`. Un grupo sin código o con un resultado que esta versión no entiende
 * se descarta (la tarjeta del grupo no se puede dibujar sin ellos); lo demás toma su valor vacío.
 */
export function normalizarMapaPorGrupos(body: unknown): RespuestaMapaPorGrupos {
  const o = esObjeto(body) ? body : {};
  const grupos = listaDe(o.grupos).flatMap((g): GrupoDelMapa[] => {
    if (!esObjeto(g)) return [];
    const codigo = textoONuloDe(g.codigo);
    if (codigo === null) return [];
    let resultado: Resultado | null = null;
    try {
      resultado = normalizarResultado(g.resultado);
    } catch {
      return [];
    }
    if (resultado === null) return [];
    return [{ codigo, etiqueta: textoONuloDe(g.etiqueta) ?? codigo, n: conteo(g.n), corte: cortesDe(g.corte), resultado }];
  });
  const codigos = (x: unknown) => listaDe(x).flatMap((c) => (textoONuloDe(c) !== null ? [textoONuloDe(c) as string] : []));
  return {
    bloque: texto(o.bloque),
    comparar: texto(o.comparar),
    via: textoONuloDe(o.via),
    motivo: textoONuloDe(o.motivo),
    causa: textoONuloDe(o.causa),
    elegidos: codigos(o.elegidos),
    sin_casos: codigos(o.sin_casos),
    con_casos: conteo(o.con_casos),
    grupos,
  };
}

/** El mapa de un bloque por cada grupo de una pregunta, en un solo pedido. Lectura pura. */
export async function apiTableroMapaPorGrupos(pedido: PedidoMapaPorGrupos, opciones: { signal?: AbortSignal } = {}): Promise<RespuestaMapaPorGrupos> {
  const cuerpo: Record<string, unknown> = { bloque: pedido.bloque, comparar: pedido.comparar };
  if (pedido.corte !== undefined && pedido.corte.length) cuerpo.corte = [...pedido.corte];
  if (pedido.grupos !== undefined && pedido.grupos.length) cuerpo.grupos = [...pedido.grupos];
  const res = await apiFetch(`${RUTA}/mapa/grupos`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(cuerpo),
    ...(opciones.signal ? { signal: opciones.signal } : {}),
  });
  return normalizarMapaPorGrupos(await manejar(res));
}
