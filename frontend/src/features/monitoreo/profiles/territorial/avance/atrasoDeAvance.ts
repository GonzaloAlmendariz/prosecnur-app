import type { MonitoreoTerritorialDashboard } from "../../../../../api/client";
import { normalizeRouteBlockCode } from "../../../routeCoverageModel";
import { fmt } from "../rotulos";
import { filasDelCorte } from "./distritosDeAvanceModelo";

/**
 * Qué distrito (o ciudad) va atrasado en Avance › Resumen y Avance › Distritos. El corte no trae los días de campo
 * planificados, así que no hay "lo esperado a la fecha": el criterio es relativo al propio estudio. Va atrasado
 * quien avanza menos de tres cuartos de lo que avanza el estudio entero. Se compara con los porcentajes ya
 * redondeados, los que se leen en la tabla, para que un "24 %" no salga atrasado frente a un umbral de "24 %".
 *
 * La decisión que apoya: a qué distrito mandar refuerzo. Por eso el atrasado lleva el color de alerta y el resto,
 * el color neutro de la barra.
 */

export const PARTE_DEL_AVANCE_DEL_ESTUDIO = 0.75;

export type UmbralDeAtraso = {
  /** Avance del estudio en porcentaje entero (cuentan sobre meta). */
  delEstudio: number;
  /** Por debajo de este porcentaje entero, atrasado. */
  umbral: number;
};

const porcentaje = (cuentan: number, meta: number) => Math.round((cuentan * 100) / meta);

/** `null` sin meta o sin avance del estudio: con todo en cero no hay contra qué comparar. */
export function umbralDeAtraso(cuentan: number, meta: number | null | undefined): UmbralDeAtraso | null {
  if (!meta || meta <= 0 || cuentan <= 0) return null;
  const delEstudio = porcentaje(cuentan, meta);
  const umbral = Math.round(delEstudio * PARTE_DEL_AVANCE_DEL_ESTUDIO);
  return umbral > 0 ? { delEstudio, umbral } : null;
}

export function estaAtrasado(cuentan: number, meta: number | null | undefined, umbral: UmbralDeAtraso | null): boolean {
  if (!umbral || !meta || meta <= 0) return false;
  return porcentaje(cuentan, meta) < umbral.umbral;
}

/** "Atrasado: menos de 47 % de avance, tres cuartos del 62 % del estudio". */
export function textoDelUmbral(umbral: UmbralDeAtraso): string {
  return `Atrasado: menos de ${fmt(umbral.umbral)} % de avance, tres cuartos del ${fmt(umbral.delEstudio)} % del estudio`;
}

const numero = (valor: unknown) => {
  const n = Number(valor);
  return Number.isFinite(n) ? n : 0;
};

export type AtrasoPorDistrito = { umbral: UmbralDeAtraso | null; atrasados: ReadonlySet<string> };

/**
 * Los distritos atrasados del corte, por ubigeo normalizado, con el mismo criterio que Avance › Distritos (cuentan
 * sobre meta de cada distrito frente a la suma de distritos). Lo usa el mapa de Recorrido para pintar en alerta los
 * mismos distritos que la tabla.
 */
export function atrasoPorDistrito(reports: MonitoreoTerritorialDashboard | null | undefined): AtrasoPorDistrito {
  const filas = filasDelCorte(reports).map((fila) => ({ ubigeo: normalizeRouteBlockCode(fila.ubigeo), cuentan: Math.max(0, Math.round(numero(fila.validas))), meta: fila.meta == null ? null : Math.max(0, Math.round(numero(fila.meta))) }));
  const conMeta = filas.filter((fila) => fila.meta != null);
  const umbral = umbralDeAtraso(conMeta.reduce((total, fila) => total + fila.cuentan, 0), conMeta.reduce((total, fila) => total + (fila.meta ?? 0), 0));
  return { umbral, atrasados: new Set(filas.filter((fila) => fila.ubigeo && estaAtrasado(fila.cuentan, fila.meta, umbral)).map((fila) => fila.ubigeo)) };
}

/** "Atrasado (menos de 47 % de avance)": la clave corta del mapa. */
export function claveCortaDelUmbral(umbral: UmbralDeAtraso): string {
  return `Atrasado (menos de ${fmt(umbral.umbral)} % de avance)`;
}
