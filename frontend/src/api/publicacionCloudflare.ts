// publicacionCloudflare.ts — cliente del enlace público del tablero en Cloudflare
// (ADR 0151, enmienda del 2026-11-23; `api/R/dashboard_tablero_enlace.R` y `api/R/router_connections.R`).
//
//   GET    /api/connections/cloudflare/token       estado enmascarado (nunca el token)
//   POST   /api/connections/cloudflare/token       {token, account_id}; un campo vacío conserva lo guardado
//   DELETE /api/connections/cloudflare/token       borra token y cuenta
//   POST   /api/connections/cloudflare/check       {ok, subdominio, ejemplo_url} o {ok: false, error}
//   GET    /api/dashboard/tablero/enlace/nombre?propuesto=  nombre con su sufijo, sin red
//   POST   /api/dashboard/tablero/enlace           {nombre, reemplazar}: lanza el job; se sigue en /api/jobs/<id>
//   GET    /api/dashboard/tablero/enlaces          enlaces de la cuenta unidos con el registro del proyecto
//   DELETE /api/dashboard/tablero/enlaces/<nombre> retira el enlace
//
// Los normalizadores son defensivos: el serializador de Conexiones puede mandar un NULL de R como `{}` o una
// lista de un elemento, y el del tablero manda `null`. El estado de la conexión nunca conserva un campo `token`
// y una máscara que no parezca máscara no se muestra. No se reexporta desde `client.ts`.

import { apiFetch, handle, headers } from "./core";

// --- Primitivas ----------------------------------------------------------------------------

type Crudo = Record<string, unknown>;

const esObjeto = (x: unknown): x is Crudo => typeof x === "object" && x !== null && !Array.isArray(x);

/** Un escalar de R puede llegar como lista de uno. */
function desenvolver(x: unknown): unknown {
  return Array.isArray(x) && x.length === 1 ? x[0] : x;
}

function texto(x: unknown): string | null {
  const v = desenvolver(x);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t && t !== "NA" ? t : null;
}

function numero(x: unknown): number | null {
  const v = desenvolver(x);
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

function logico(x: unknown): boolean | null {
  const v = desenvolver(x);
  return typeof v === "boolean" ? v : null;
}

function objeto(x: unknown): Crudo {
  const v = desenvolver(x);
  return esObjeto(v) ? v : {};
}

function lista(x: unknown): unknown[] {
  if (Array.isArray(x)) return x;
  return esObjeto(x) && Object.keys(x).length === 0 ? [] : x === null || x === undefined ? [] : [x];
}

const JSON_CABECERAS = () => headers({ "Content-Type": "application/json" });

// --- Conexión ------------------------------------------------------------------------------

export type EstadoConexionCloudflare = {
  /** Hay token guardado en este equipo. */
  tieneToken: boolean;
  /** El token enmascarado ("abcd...uvwxyz"); vacío si no hay o si no llegó enmascarado. */
  tokenEnmascarado: string;
  /** Identificador de cuenta, 32 caracteres hexadecimales. */
  cuenta: string | null;
  /** El último subdominio leído de la cuenta; null si nunca se probó la conexión. */
  subdominio: string | null;
};

/** Token y cuenta guardados: solo así se puede publicar con enlace. */
export function conexionCompleta(c: EstadoConexionCloudflare | null): boolean {
  return Boolean(c && c.tieneToken && c.cuenta);
}

/**
 * Una máscara de Conexiones tiene "..." en medio o asteriscos al inicio (`.connections_mask_secret`). Cualquier
 * otra cosa podría ser el token entero: no se muestra.
 */
export function mascaraSegura(x: unknown): string {
  const t = texto(x);
  if (!t) return "";
  if (t.includes("...") && t.length <= 16) return t;
  if (/^\*+.{0,2}$/.test(t)) return t;
  return "";
}

export function normalizarConexionCloudflare(x: unknown): EstadoConexionCloudflare {
  const o = objeto(x);
  // Solo se leen estos campos: un `token` que llegara por error no entra en el estado.
  return {
    tieneToken: logico(o.has_token) === true,
    tokenEnmascarado: mascaraSegura(o.masked_token),
    cuenta: texto(o.account_id),
    subdominio: texto(o.subdominio),
  };
}

export type PruebaDeConexion =
  | { ok: true; subdominio: string; ejemploUrl: string | null }
  | { ok: false; codigo: string | null; causa: string };

export function normalizarPruebaDeConexion(x: unknown): PruebaDeConexion {
  const o = objeto(x);
  const subdominio = texto(o.subdominio);
  if (logico(o.ok) === true && subdominio) return { ok: true, subdominio, ejemploUrl: texto(o.ejemplo_url) };
  const e = objeto(o.error);
  return {
    ok: false,
    codigo: texto(e.code),
    causa: texto(e.message) ?? texto(o.error) ?? "Cloudflare no respondió con el subdominio de la cuenta.",
  };
}

export async function apiCloudflareConexion(): Promise<EstadoConexionCloudflare> {
  return normalizarConexionCloudflare(await handle<unknown>(await apiFetch("/api/connections/cloudflare/token", { headers: headers() })));
}

/** Guarda token y cuenta. Un campo vacío conserva lo que ya estaba guardado. */
export async function apiCloudflareGuardar(datos: { token: string; cuenta: string }): Promise<EstadoConexionCloudflare> {
  return normalizarConexionCloudflare(
    await handle<unknown>(
      await apiFetch("/api/connections/cloudflare/token", {
        method: "POST",
        headers: JSON_CABECERAS(),
        body: JSON.stringify({ token: datos.token.trim(), account_id: datos.cuenta.trim() }),
      }),
    ),
  );
}

export async function apiCloudflareQuitar(): Promise<EstadoConexionCloudflare> {
  return normalizarConexionCloudflare(
    await handle<unknown>(await apiFetch("/api/connections/cloudflare/token", { method: "DELETE", headers: headers() })),
  );
}

export async function apiCloudflareProbar(): Promise<PruebaDeConexion> {
  return normalizarPruebaDeConexion(
    await handle<unknown>(await apiFetch("/api/connections/cloudflare/check", { method: "POST", headers: JSON_CABECERAS(), body: "{}" })),
  );
}

// --- Nombre del enlace -----------------------------------------------------------------------

export type PropuestaDeNombre = {
  /** Nombre completo con el sufijo que pone la app; null si lo escrito no vale. */
  nombre: string | null;
  valido: boolean;
  motivo: string | null;
  /** "este_tablero": el nombre ya es un enlace de este tablero y publicar reemplaza su contenido. */
  ocupadoPor: "este_tablero" | "otro" | null;
  /** Dirección completa; null si todavía no se conoce el subdominio de la cuenta. */
  url: string | null;
};

export function normalizarPropuestaDeNombre(x: unknown): PropuestaDeNombre {
  const o = objeto(x);
  const ocupado = texto(o.ocupado_por);
  const nombre = texto(o.nombre);
  return {
    nombre,
    valido: logico(o.valido) === true && nombre !== null,
    motivo: texto(o.motivo),
    ocupadoPor: ocupado === "este_tablero" || ocupado === "otro" ? ocupado : null,
    url: texto(o.url),
  };
}

/** Sin `propuesto`, el enlace que el tablero ya tiene (si tiene). */
export async function apiTableroEnlaceNombre(propuesto?: string | null): Promise<PropuestaDeNombre> {
  const q = propuesto && propuesto.trim() ? `?propuesto=${encodeURIComponent(propuesto.trim())}` : "";
  return normalizarPropuestaDeNombre(
    await handle<unknown>(await apiFetch(`/api/dashboard/tablero/enlace/nombre${q}`, { headers: headers() })),
  );
}

// --- Publicación -------------------------------------------------------------------------------

/** Arranque del job: lleva `job_id` con ese nombre para que el kit de entregables lo siga. */
export type EnlaceLanzado = { job_id: string; kind: string; ya_en_curso: boolean };

export function normalizarEnlaceLanzado(x: unknown): EnlaceLanzado {
  const o = objeto(x);
  const id = texto(o.job_id);
  if (!id) throw new Error("La publicación con enlace no devolvió su trabajo.");
  return { job_id: id, kind: texto(o.kind) ?? "dashboard.tablero_enlace", ya_en_curso: logico(o.ya_en_curso) === true };
}

export async function apiTableroEnlacePublicar(datos: { nombre: string; reemplazar: boolean }): Promise<EnlaceLanzado> {
  return normalizarEnlaceLanzado(
    await handle<unknown>(
      await apiFetch("/api/dashboard/tablero/enlace", {
        method: "POST",
        headers: JSON_CABECERAS(),
        body: JSON.stringify({ nombre: datos.nombre, reemplazar: datos.reemplazar }),
      }),
    ),
  );
}

export type ResultadoDelEnlace = {
  nombre: string;
  url: string;
  /** El enlace respondió al comprobarlo; si no, `aviso` dice que puede tardar. */
  comprobado: boolean;
  aviso: string | null;
  archivos: number | null;
  pesoBytes: number | null;
  publicadoEn: string | null;
};

/** `result_data` de un job de enlace que terminó bien; null si no trae la dirección. */
export function normalizarResultadoDelEnlace(x: unknown): ResultadoDelEnlace | null {
  const o = objeto(x);
  const nombre = texto(o.nombre);
  const url = texto(o.url);
  if (!nombre || !url) return null;
  return {
    nombre,
    url,
    comprobado: logico(o.comprobado) === true,
    aviso: texto(o.aviso),
    archivos: numero(o.archivos),
    pesoBytes: numero(o.peso_bytes),
    publicadoEn: texto(o.publicado_en),
  };
}

// --- Lista y retiro ------------------------------------------------------------------------------

export type EnlacePublicado = {
  nombre: string;
  url: string | null;
  publicadoEn: string | null;
  modificadoEn: string | null;
  revisionPublicada: number | null;
  revisionActual: number | null;
  desactualizado: boolean;
  pesoBytes: number | null;
  archivos: number | null;
  /** false: registrado en el proyecto pero ya no está en la cuenta; null: no se pudo consultar la cuenta. */
  enLaCuenta: boolean | null;
  /** false: un tablero publicado desde otro proyecto, sin acciones de reemplazo. */
  enEsteProyecto: boolean;
};

export type AvisoDeEnlaces = { codigo: "sin_credencial" | "cuenta_no_disponible" | string; mensaje: string | null; code: string | null };

export type ListaDeEnlaces = {
  cuenta: { subdominio: string } | null;
  enlaces: EnlacePublicado[];
  avisos: AvisoDeEnlaces[];
};

export function normalizarListaDeEnlaces(x: unknown): ListaDeEnlaces {
  const o = objeto(x);
  const c = objeto(o.cuenta);
  const sub = texto(c.subdominio);
  return {
    cuenta: sub ? { subdominio: sub } : null,
    enlaces: lista(o.enlaces).flatMap((raw) => {
      const e = objeto(raw);
      const nombre = texto(e.nombre);
      if (!nombre) return [];
      return [{
        nombre,
        url: texto(e.url),
        publicadoEn: texto(e.publicado_en),
        modificadoEn: texto(e.modificado_en),
        revisionPublicada: numero(e.revision_publicada),
        revisionActual: numero(e.revision_actual),
        desactualizado: logico(e.desactualizado) === true,
        pesoBytes: numero(e.peso_bytes),
        archivos: numero(e.archivos),
        enLaCuenta: logico(e.en_la_cuenta),
        enEsteProyecto: logico(e.en_este_proyecto) !== false,
      }];
    }),
    avisos: lista(o.avisos).flatMap((raw) => {
      const a = objeto(raw);
      const codigo = texto(a.codigo);
      return codigo ? [{ codigo, mensaje: texto(a.mensaje), code: texto(a.code) }] : [];
    }),
  };
}

export async function apiTableroEnlaces(): Promise<ListaDeEnlaces> {
  return normalizarListaDeEnlaces(await handle<unknown>(await apiFetch("/api/dashboard/tablero/enlaces", { headers: headers() })));
}

export type EnlaceRetirado = { retirado: string; yaNoEstaba: boolean };

export async function apiTableroEnlaceRetirar(nombre: string): Promise<EnlaceRetirado> {
  const o = objeto(
    await handle<unknown>(
      await apiFetch(`/api/dashboard/tablero/enlaces/${encodeURIComponent(nombre)}`, { method: "DELETE", headers: headers() }),
    ),
  );
  return { retirado: texto(o.retirado) ?? nombre, yaNoEstaba: logico(o.ya_no_estaba) === true };
}
