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
//
// No se reexporta desde el barrel `client.ts`. Los normalizadores viven en
// `features/dashboard/tablero/modelo/normalizar.ts` porque el visor publicado no
// puede importar `src/api`; ese módulo es puro y no importa nada de la app, así
// que no forma ciclo con `api-client`.

import { ApiError, apiFetch, handle, headers } from "./core";
import {
  ErrorDeTablero,
  normalizarFuente,
  normalizarPaqueteLanzado,
  normalizarRespuestaResolver,
  normalizarResumenDelPaquete,
  normalizarTablero,
} from "../features/dashboard/tablero/modelo/normalizar";
import type {
  Consulta,
  Filtro,
  FuenteDelTablero,
  PaqueteLanzado,
  RespuestaResolver,
  ResumenDelPaquete,
  Tablero,
} from "../features/dashboard/tablero/modelo/tipos";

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
  return normalizarTablero(esObjeto(body) ? body.documento : undefined);
}

/** Documento del tablero con su revisión. No escribe ni marca el proyecto. */
export async function apiTableroLeer(): Promise<Tablero> {
  return documentoDe(await handle<unknown>(await apiFetch(RUTA, { headers: headers() })));
}

/**
 * Guarda el documento. Se valida aquí con las reglas de R antes de mandarlo (un
 * `ErrorDeTablero` no llega a la red). Con una revisión vieja lanza
 * `ConflictoDeRevision`. Devuelve el documento guardado, con la revisión nueva.
 * @throws {ErrorAlGuardar}
 */
export async function apiTableroGuardar(documento: Tablero, expectedRevision: number): Promise<Tablero> {
  const limpio = normalizarTablero(documento);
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
};

/**
 * Resuelve bloques guardados y consultas sueltas. Sin `bloques` ni `consultas`,
 * R resuelve todos los bloques del documento guardado.
 */
export async function apiTableroResolver(pedido: PedidoResolver = {}): Promise<RespuestaResolver> {
  const cuerpo: Record<string, unknown> = {};
  if (pedido.bloques !== undefined) cuerpo.bloques = [...pedido.bloques];
  if (pedido.consultas !== undefined && Object.keys(pedido.consultas).length) cuerpo.consultas = pedido.consultas;
  if (pedido.corte !== undefined && pedido.corte.length) cuerpo.corte = [...pedido.corte];
  return normalizarRespuestaResolver(
    await handle<unknown>(
      await apiFetch(`${RUTA}/resolver`, {
        method: "POST",
        headers: headers({ "Content-Type": "application/json" }),
        body: JSON.stringify(cuerpo),
      }),
    ),
  );
}

/** Plantillas con que se empieza un tablero (etapa E1 del plan). */
export const PLANTILLAS_TABLERO = ["panorama", "blanco"] as const;
export type ClavePlantilla = (typeof PLANTILLAS_TABLERO)[number];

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

/** Base que usa el tablero y variables que ofrece, con sus categorías de filtro. */
export async function apiTableroFuente(): Promise<FuenteDelTablero> {
  return normalizarFuente(await handle<unknown>(await apiFetch(`${RUTA}/fuente`, { headers: headers() })));
}

/** Lo que tendría el paquete (estados, peso y tiempo estimados), sin armarlo. */
export async function apiTableroPaqueteResumen(): Promise<ResumenDelPaquete> {
  return normalizarResumenDelPaquete(
    await handle<unknown>(await apiFetch(`${RUTA}/paquete/resumen`, { headers: headers() })),
  );
}

/** Lanza el armado del paquete. El progreso y el resultado se leen con `apiJobStatus(job_id)`. */
export async function apiTableroPaqueteLanzar(): Promise<PaqueteLanzado> {
  return normalizarPaqueteLanzado(
    await handle<unknown>(await apiFetch(`${RUTA}/paquete`, { method: "POST", headers: headers() })),
  );
}
