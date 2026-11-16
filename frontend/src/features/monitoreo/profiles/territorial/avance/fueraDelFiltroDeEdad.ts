import { normalizeTerritorialSinEdad, type MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { enumerar } from "../../../../../lib/enumerar";
import { fmt, nombreDeDistrito } from "../rotulos";

/**
 * El filtro de edad del envío en el avance general (Z21, ADR 0147 §10). El motor deja fuera del avance la encuesta
 * cuya edad cae fuera del rango y publica cuántas son (`advance$fuera_del_filtro`, y por distrito en
 * `district_progress[i]$fuera_del_filtro`). Sin filtro declarado no viene nada y no se dice nada.
 */
export type FueraDelFiltroDeEdad = {
  /** Encuestas fuera del rango: no cuentan para la meta ni en su distrito. */
  n: number;
  /** Efectivas sin edad: cuentan, porque sin la edad no se puede aplicar el filtro. */
  sinEdad: number;
  /** "18 a 25 años", "desde 18 años" o "hasta 25 años"; vacío si el motor no publicó el rango. */
  rango: string;
  /** "35 encuestas quedan fuera del filtro de edad (18 a 25 años)"; vacío con n = 0. */
  frase: string;
  /** El aviso del motor para las efectivas sin edad; vacío si no hay. */
  avisoSinEdad: string;
  /** Por ubigeo del distrito, solo los que tienen alguna fuera del filtro. */
  porDistrito: ReadonlyMap<string, number>;
  /**
   * Z23 (ADR 0147, precisiones): con el motor revisado la efectiva sin edad NO cuenta y se lista por unidad. `null`
   * con un corte anterior, que todavía la contaba y solo traía `aviso_sin_edad`.
   */
  lineas: {
    fuera: { rotulo: string; n: number };
    sinEdad: { rotulo: string; n: number; porUnidad: string };
    sinEdadPorDistrito: ReadonlyMap<string, number>;
  } | null;
};

function entero(valor: unknown): number {
  const numero = Number(valor);
  return Number.isFinite(numero) && numero > 0 ? Math.round(numero) : 0;
}

function edad(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  const numero = Number(valor);
  return Number.isFinite(numero) ? Math.round(numero) : null;
}

export const ROTULO_FUERA_DEL_FILTRO = "Fuera del filtro de edad (no elegible)";
export const ROTULO_SIN_EDAD = "Sin edad legible (no cuenta hasta corregirla)";

function textoDe(valor: unknown): string {
  return typeof valor === "string" ? valor.trim() : "";
}

export function rangoDeEdad(min: number | null, max: number | null): string {
  if (min !== null && max !== null) return `${min} a ${max} años`;
  if (min !== null) return `desde ${min} años`;
  if (max !== null) return `hasta ${max} años`;
  return "";
}

export function fraseFueraDelFiltro(n: number, rango: string): string {
  if (n <= 0) return "";
  const sujeto = n === 1 ? "encuesta queda" : "encuestas quedan";
  return `${fmt(n)} ${sujeto} fuera del filtro de edad${rango ? ` (${rango})` : ""}`;
}

/** Lectura defensiva de lo que publica el motor: `null` si el corte no trae el filtro o no deja nada que decir. */
export function fueraDelFiltroDeEdad(reports: MonitoreoTerritorialDashboard | null | undefined): FueraDelFiltroDeEdad | null {
  const crudo: unknown = reports?.advance?.fuera_del_filtro;
  if (!crudo || typeof crudo !== "object") return null;
  const r = crudo as Record<string, unknown>;
  const n = entero(r.n);
  const sinEdad = entero(r.sin_edad);
  if (!n && !sinEdad) return null;
  const rango = rangoDeEdad(edad(r.min), edad(r.max));
  const porDistrito = new Map<string, number>();
  const sinEdadPorDistrito = new Map<string, number>();
  for (const fila of reports?.advance?.district_progress ?? []) {
    const cuantas = entero(fila.no_elegibles ?? fila.fuera_del_filtro);
    const ubigeo = String(fila.ubigeo ?? "").trim();
    if (cuantas && ubigeo) porDistrito.set(ubigeo, cuantas);
    const sinEdadDelDistrito = entero(fila.sin_edad);
    if (sinEdadDelDistrito && ubigeo) sinEdadPorDistrito.set(ubigeo, sinEdadDelDistrito);
  }
  const sinEdadNueva = normalizeTerritorialSinEdad(reports?.advance?.sin_edad);
  return {
    n,
    sinEdad,
    rango,
    frase: fraseFueraDelFiltro(n, rango),
    avisoSinEdad: sinEdad && typeof r.aviso_sin_edad === "string" ? r.aviso_sin_edad.trim() : "",
    porDistrito,
    lineas: sinEdadNueva
      ? {
        fuera: { rotulo: textoDe(r.rotulo) || ROTULO_FUERA_DEL_FILTRO, n },
        sinEdad: {
          rotulo: sinEdadNueva.rotulo || ROTULO_SIN_EDAD,
          n: sinEdadNueva.n,
          porUnidad: enumerar(sinEdadNueva.porUnidad.map((unidad) => `${fmt(unidad.n)} en ${nombreDeDistrito(unidad.nombre)}`)),
        },
        sinEdadPorDistrito,
      }
      : null,
  };
}
