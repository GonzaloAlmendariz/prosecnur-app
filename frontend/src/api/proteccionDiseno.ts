// proteccionDiseno.ts — protección del diseño del estudio con clave (ADR 0162).
//
// El motor guarda en el .pulso el hash de la clave y rechaza con 423
// (`E_DISENO_PROTEGIDO`) las escrituras de Cálculo de muestra, Hojas de ruta y
// el tipo de la Ficha mientras el diseño esté bloqueado. `rutas_bloqueadas` es
// la misma lista con que el motor decide: el cliente la usa para no pedir.

import { apiFetch, handle, headers } from "./core";

export type RutaBloqueada = { metodo: string; patron: string };

export type EstadoProteccionDiseno = {
  /** El proyecto tiene clave. */
  activa: boolean;
  /** Tiene clave y esta sesión no la desbloqueó: el diseño se ve pero no se cambia. */
  bloqueada: boolean;
  /** Cuándo se puso la clave (ISO), o vacío. */
  desde: string;
  modulos: string[];
  rutasBloqueadas: RutaBloqueada[];
};

export const PROTECCION_DISENO_VACIA: EstadoProteccionDiseno = {
  activa: false,
  bloqueada: false,
  desde: "",
  modulos: [],
  rutasBloqueadas: [],
};

type Crudo = Record<string, unknown>;
const obj = (x: unknown): Crudo => (x && typeof x === "object" && !Array.isArray(x) ? (x as Crudo) : {});
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : x == null || typeof x === "object" ? [] : [x]);
const txt = (x: unknown): string => (Array.isArray(x) ? txt(x[0]) : x == null || typeof x === "object" ? "" : String(x));

export function normalizarProteccionDiseno(x: unknown): EstadoProteccionDiseno {
  const r = obj(x);
  const activa = r.activa === true;
  return {
    activa,
    bloqueada: activa && r.bloqueada === true,
    desde: txt(r.desde),
    modulos: arr(r.modulos).map(txt).filter(Boolean),
    rutasBloqueadas: arr(r.rutas_bloqueadas)
      .map((ruta) => ({ metodo: txt(obj(ruta).metodo).toUpperCase(), patron: txt(obj(ruta).patron) }))
      .filter((ruta) => ruta.metodo && ruta.patron),
  };
}

const RUTA = "/api/project/proteccion-diseno";

async function pedir(sufijo: string, clave?: string): Promise<EstadoProteccionDiseno> {
  const res = await apiFetch(`${RUTA}/${sufijo}`, {
    method: "POST",
    headers: headers({ "Content-Type": "application/json" }),
    body: JSON.stringify(clave === undefined ? {} : { clave }),
  });
  return normalizarProteccionDiseno(await handle<unknown>(res));
}

export async function apiProteccionDisenoEstado(): Promise<EstadoProteccionDiseno> {
  return normalizarProteccionDiseno(await handle<unknown>(await apiFetch(RUTA, { headers: headers() })));
}

export const apiProteccionDisenoActivar = (clave: string) => pedir("activar", clave);
export const apiProteccionDisenoDesbloquear = (clave: string) => pedir("desbloquear", clave);
export const apiProteccionDisenoBloquear = () => pedir("bloquear");
export const apiProteccionDisenoQuitar = (clave: string) => pedir("quitar", clave);

/** ¿El motor rechazaría esta escritura? Misma regla que `proteccion_diseno_ruta_bloqueada()`. */
export function rutaDeDisenoBloqueada(rutas: readonly RutaBloqueada[], metodo: string, ruta: string): boolean {
  const m = metodo.toUpperCase();
  if (m === "GET" || m === "HEAD" || m === "OPTIONS") return false;
  const camino = ruta.startsWith("/") ? ruta : `/${ruta}`;
  return rutas.some((r) => {
    if (r.metodo !== "*" && r.metodo !== m) return false;
    try {
      return new RegExp(r.patron).test(camino);
    } catch {
      return false;
    }
  });
}
