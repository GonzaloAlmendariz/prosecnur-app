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
  /** Población censada (Directorio Nacional de Centros Poblados, CPV 2017); null si el directorio no lo trae. */
  poblacion: number | null;
  /** Viviendas particulares, ocupadas y desocupadas. */
  viviendas: number | null;
  /** Metros sobre el nivel del mar. */
  altitud: number | null;
  /** Región natural según piso altitudinal (Chala, Quechua, Suni, Puna, Omagua…). */
  regionNatural: string;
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
    return [{
      idccpp,
      codccpp: texto(x.codccpp) || idccpp.slice(6),
      nombre: texto(x.nombre),
      area: area === "urbana" || area === "rural" ? area : "",
      lon,
      lat,
      poblacion: numero(x.poblacion),
      viviendas: numero(x.viviendas),
      altitud: numero(x.altitud),
      regionNatural: texto(x.region_natural),
    }];
  });
  const alertas = Array.isArray(o.alerts) ? o.alerts : [];
  const primera = alertas[0] && typeof alertas[0] === "object" ? texto((alertas[0] as Record<string, unknown>).message) : "";
  return { ok: escalar(o.ok) === true, ubigeo: texto(o.ubigeo), distrito: texto(o.distrito), centros, aviso: primera || null };
}

export async function apiHojasRutaCentrosPoblados(ubigeo: string): Promise<CentrosPobladosDistrito> {
  const params = new URLSearchParams({ ubigeo });
  return normalizarCentrosPoblados(await handle<unknown>(await apiFetch(`/api/hojas-ruta/centros-poblados?${params.toString()}`)));
}

/** Un distrito del índice nacional (IGN vía OCHA): para abrir los que no están en las ciudades del atlas. */
export type DistritoPeru = {
  ubigeo: string;
  distrito: string;
  provincia: string;
  departamento: string;
  /**
   * El IGN lo publica junto con otro distrito en un solo contorno (Mazamari y Pangoa van en 120699): el ubigeo de ese
   * contorno y su nombre. Ausente en los demás.
   */
  contorno?: string;
  contornoNombre?: string;
  /** En el contorno común: los distritos del censo que junta. */
  contornoComun?: string[];
};

export function normalizarDistritosPeru(r: unknown): DistritoPeru[] {
  const o = r && typeof r === "object" ? (r as Record<string, unknown>) : {};
  const filas = Array.isArray(o.distritos) ? o.distritos : [];
  return filas.flatMap((f): DistritoPeru[] => {
    if (!f || typeof f !== "object") return [];
    const x = f as Record<string, unknown>;
    const ubigeo = texto(x.ubigeo);
    if (!/^\d{6}$/.test(ubigeo)) return [];
    const contorno = texto(x.contorno);
    const comun = Array.isArray(x.contorno_comun) ? x.contorno_comun.map(texto).filter((u) => /^\d{6}$/.test(u)) : [];
    return [{
      ubigeo,
      distrito: texto(x.distrito),
      provincia: texto(x.provincia),
      departamento: texto(x.departamento),
      ...(/^\d{6}$/.test(contorno) ? { contorno, contornoNombre: texto(x.contorno_nombre) } : {}),
      ...(comun.length ? { contornoComun: comun } : {}),
    }];
  });
}

export async function apiHojasRutaDistritosPeru(): Promise<DistritoPeru[]> {
  return normalizarDistritosPeru(await handle<unknown>(await apiFetch("/api/hojas-ruta/distritos-peru")));
}

/** Contornos de los distritos de un departamento, como GeoJSON (se leen con `contornosDeCobertura`). */
export async function apiHojasRutaContornosDistritos(departamento: string): Promise<{ features?: unknown[] }> {
  const params = new URLSearchParams({ departamento });
  return handle<{ features?: unknown[] }>(await apiFetch(`/api/hojas-ruta/contornos-distritos?${params.toString()}`));
}
