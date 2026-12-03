import { apiFetch, handle } from "./core";

/** Un centro poblado del Censo 2017 (capa CPV2017_CENTROS_POBLADOS del INEI). */
export type CentroPoblado = {
  /** Código del censo: ubigeo (6) + código del centro poblado (4). */
  idccpp: string;
  codccpp: string;
  nombre: string;
  area: "urbana" | "rural" | "";
  lon: number;
  lat: number;
};

export type CentrosPobladosDistrito = {
  ok: boolean;
  ubigeo: string;
  distrito: string;
  centros: CentroPoblado[];
  /** Aviso del motor cuando el distrito no figura en la capa. */
  aviso: string | null;
};

const escalar = (v: unknown): unknown => (Array.isArray(v) ? v[0] : v);
const texto = (v: unknown): string => {
  const x = escalar(v);
  return typeof x === "string" ? x : "";
};
const numero = (v: unknown): number | null => {
  const x = escalar(v);
  return typeof x === "number" && Number.isFinite(x) ? x : null;
};

/** Normalizador defensivo: descarta filas sin código o sin coordenadas en vez de dibujarlas en (0, 0). */
export function normalizarCentrosPoblados(r: unknown): CentrosPobladosDistrito {
  const o = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
  const filas = Array.isArray(o.centros) ? o.centros : [];
  const centros = filas.flatMap((f): CentroPoblado[] => {
    if (!f || typeof f !== "object") return [];
    const x = f as Record<string, unknown>;
    const idccpp = texto(x.idccpp);
    const lon = numero(x.lon);
    const lat = numero(x.lat);
    if (!/^\d{10}$/.test(idccpp) || lon === null || lat === null) return [];
    const area = texto(x.area);
    return [{ idccpp, codccpp: texto(x.codccpp) || idccpp.slice(6), nombre: texto(x.nombre), area: area === "urbana" || area === "rural" ? area : "", lon, lat }];
  });
  const alertas = Array.isArray(o.alerts) ? o.alerts : [];
  const primera = alertas[0] && typeof alertas[0] === "object" ? texto((alertas[0] as Record<string, unknown>).message) : "";
  return { ok: escalar(o.ok) === true, ubigeo: texto(o.ubigeo), distrito: texto(o.distrito), centros, aviso: primera || null };
}

export async function apiHojasRutaCentrosPoblados(ubigeo: string): Promise<CentrosPobladosDistrito> {
  const params = new URLSearchParams({ ubigeo });
  return normalizarCentrosPoblados(await handle<unknown>(await apiFetch(`/api/hojas-ruta/centros-poblados?${params.toString()}`)));
}
