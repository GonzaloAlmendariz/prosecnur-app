import { formatoDecimal } from "../../../../../lib/formatoNumero";
import type { MonitoreoTerritorialDashboard, TerritorialResponseAuditRow } from "../../../../../api/client";
import {
  TERRITORIAL_DURATION_SHORT_SECONDS,
  TERRITORIAL_DURATION_VERY_SHORT_SECONDS,
  territorialDurationOperationalStatusFromValues,
} from "../../../territorialDuration";
import { nombreDeDistrito } from "../rotulos";
import { leerDistanciaPropia } from "../../../../../api/monitoreoDistanciaPropia";

/**
 * Control › Señales (territorial.md §3.7): la distribución de la distancia del
 * GPS a la manzana y de la duración, y las señales por distrito. Todo sale de
 * `response_audit` del corte de Validación; la base de la matriz son los casos
 * del corte con distrito.
 */

export type Tramo = { desde: number; hasta: number | null; rotulo: string; casos: number; marca?: "revision" | "lejos" | "muy-corta" | "corta" };

export type Histograma = { tramos: Tramo[]; base: number; mediana: number | null };

export type FilaDeSenales = {
  distrito: string;
  casos: number;
  enManzana: number;
  hasta150: number;
  de150a300: number;
  mas300: number;
  /** Fuera por distancia, pero con precisión declarada mayor que esa distancia: no se juzga (Gonzalo, 2026-12-11). */
  impreciso: number;
  sinGps: number;
  sinCruce: number;
  corta: number;
  muyCorta: number;
};

/** La misma fila por encuestador: a quién revisar primero. */
export type FilaDeEncuestador = FilaDeSenales & { codigo: string; nombre: string };

export type ModeloSenales = {
  disponible: boolean;
  distancia: Histograma;
  duracion: Histograma;
  distritos: FilaDeSenales[];
  /** Los encuestadores con más casos a más de 300 m primero. */
  encuestadores: FilaDeEncuestador[];
  total: FilaDeSenales;
  /** Casos que cuentan pero sin distrito: quedan fuera de la matriz y se declaran. */
  sinDistrito: number;
  /** Casos del corte que no cuentan (sin consentimiento o no válidos): fuera de las señales. */
  fuera: number;
  /** Los cortes de duración con que se armaron el histograma y las columnas de la matriz. */
  cortes: CortesDeDuracion;
};

const CORTES_DE_DISTANCIA = [0, 25, 50, 100, 150, 200, 300, 500, 1000, 2000];
const CORTES_DE_DURACION_MIN = [0, 2, 5, 10, 15, 20, 30, 45, 60, 120];

/** Cortes de duración del estudio (los publica el motor en `calidad_duracion_resumen`), en segundos. */
export type CortesDeDuracion = { umbral: number; muyCorta: number; apartar: number };
export const CORTES_POR_DEFECTO: CortesDeDuracion = {
  umbral: TERRITORIAL_DURATION_SHORT_SECONDS,
  muyCorta: TERRITORIAL_DURATION_VERY_SHORT_SECONDS,
  apartar: 7200,
};

/** Los tramos fijos con el umbral y la muy corta del estudio dentro, hasta el corte de las apartadas. */
function tramosDeDuracion(cortes: CortesDeDuracion): number[] {
  const tope = cortes.apartar / 60;
  return [...new Set([...CORTES_DE_DURACION_MIN, cortes.muyCorta / 60, cortes.umbral / 60])]
    .filter((corte) => corte < tope)
    .sort((a, b) => a - b);
}

function mediana(valores: number[]): number | null {
  if (!valores.length) return null;
  const orden = [...valores].sort((a, b) => a - b);
  const medio = Math.floor(orden.length / 2);
  return orden.length % 2 ? orden[medio] : (orden[medio - 1] + orden[medio]) / 2;
}

function rotuloDeTramo(desde: number, hasta: number | null, unidad: string): string {
  if (hasta == null) return `${formatoDecimal(desde, 3)} ${unidad} o más`;
  if (desde === 0) return `Menos de ${formatoDecimal(hasta, 3)} ${unidad}`;
  return `${formatoDecimal(desde, 3)} a ${formatoDecimal(hasta, 3)} ${unidad}`;
}

function histograma(valores: number[], cortes: readonly number[], unidad: string, marca: (desde: number) => Tramo["marca"]): Histograma {
  const tramos: Tramo[] = cortes.map((desde, indice) => {
    const hasta = cortes[indice + 1] ?? null;
    return { desde, hasta, rotulo: rotuloDeTramo(desde, hasta, unidad), casos: 0, marca: marca(desde) };
  });
  for (const valor of valores) {
    const tramo = tramos.find((item) => valor >= item.desde && (item.hasta == null || valor < item.hasta));
    if (tramo) tramo.casos += 1;
  }
  return { tramos, base: valores.length, mediana: mediana(valores) };
}

// La distancia que juzga el motor (la de la manzana de su UMP, `own_block_distance_m`), la misma que fija
// `geo_estado`. La de la manzana más cercana de la muestra puede ser de otra UMP: con ella el histograma daba
// 16 casos a más de 300 m y la matriz 21 en el mismo corte.
function distanciaDe(fila: TerritorialResponseAuditRow): number | null {
  if (fila.geo_estado === "geo_sin_gps" || fila.geo_estado === "geo_sin_cruce") return null;
  const valor = leerDistanciaPropia(fila).metros;
  return valor != null && Number.isFinite(valor) && valor >= 0 ? valor : null;
}

function encuestadorDe(fila: TerritorialResponseAuditRow): { codigo: string; nombre: string } {
  const codigo = String(fila.pulso_code ?? "").trim();
  const nombre = String(fila.enumerator_assigned ?? "").trim();
  return { codigo, nombre: nombre || (codigo ? "" : "Sin código de encuestador") };
}

function acumular(acumulado: FilaDeSenales, fila: TerritorialResponseAuditRow): void {
  acumulado.casos += 1;
  if (fila.geo_estado === "geo_ok") acumulado.enManzana += 1;
  else if (fila.geo_estado === "geo_cerca") acumulado.hasta150 += 1;
  else if (fila.geo_estado === "geo_revision") acumulado.de150a300 += 1;
  else if (fila.geo_estado === "geo_no_defendible") acumulado.mas300 += 1;
  else if (fila.geo_estado === "geo_impreciso") acumulado.impreciso += 1;
  else if (fila.geo_estado === "geo_sin_cruce") acumulado.sinCruce += 1;
  else acumulado.sinGps += 1;
  const segundos = Number(fila.duration_seconds);
  const estado = territorialDurationOperationalStatusFromValues({
    seconds: Number.isFinite(segundos) && segundos > 0 ? segundos : null,
    durationStatus: fila.duration_status,
    durationOperationalStatus: fila.duration_operational_status,
    durationOperationalLabel: fila.duration_operational_label,
  });
  if (estado === "muy_corto") acumulado.muyCorta += 1;
  else if (estado === "corto") acumulado.corta += 1;
}

function filaVacia(distrito: string): FilaDeSenales {
  return { distrito, casos: 0, enManzana: 0, hasta150: 0, de150a300: 0, mas300: 0, impreciso: 0, sinGps: 0, sinCruce: 0, corta: 0, muyCorta: 0 };
}

export function construirSenales(
  reports: MonitoreoTerritorialDashboard | null | undefined,
  cortes: CortesDeDuracion = CORTES_POR_DEFECTO,
): ModeloSenales {
  const filas = Array.isArray(reports?.response_audit) ? reports.response_audit : [];
  // Una sola base para toda la pestaña, la del motor: cuenta si es efectiva y
  // válida (`advance_valid & source_effective`, monitoreo_engine.R; nulo cuenta).
  // Los rechazos de consentimiento duran poco por naturaleza y el motor nunca
  // los revisa: dentro del histograma inflaban «menos de 2 min» (17 contra 3).
  const base = filas.filter((fila) => fila.advance_valid !== false && fila.source_effective !== false);
  const fuera = filas.length - base.length;
  const distancias = base.map(distanciaDe).filter((valor): valor is number => valor != null);
  const duraciones = base
    .map((fila) => Number(fila.duration_seconds))
    // Las apartadas (formulario abierto, más del máximo del estudio) no entran en la escala ni en la mediana.
    .filter((segundos) => Number.isFinite(segundos) && segundos > 0 && segundos <= cortes.apartar)
    .map((segundos) => segundos / 60);

  const porDistrito = new Map<string, FilaDeSenales>();
  const porEncuestador = new Map<string, FilaDeEncuestador>();
  let sinDistrito = 0;
  for (const fila of base) {
    const { codigo, nombre } = encuestadorDe(fila);
    const clave = codigo || nombre;
    const delEncuestador = porEncuestador.get(clave) ?? { ...filaVacia(""), codigo, nombre };
    acumular(delEncuestador, fila);
    porEncuestador.set(clave, delEncuestador);
    if (!String(fila.distrito ?? "").trim()) {
      sinDistrito += 1;
      continue;
    }
    const nombreDistrito = nombreDeDistrito(fila.distrito);
    const acumulado = porDistrito.get(nombreDistrito) ?? filaVacia(nombreDistrito);
    acumular(acumulado, fila);
    porDistrito.set(nombreDistrito, acumulado);
  }
  const distritos = [...porDistrito.values()].sort((a, b) => a.distrito.localeCompare(b.distrito, "es"));
  const encuestadores = [...porEncuestador.values()].sort((a, b) => (
    b.mas300 - a.mas300 || b.de150a300 - a.de150a300 || b.hasta150 - a.hasta150
    || (b.muyCorta + b.corta) - (a.muyCorta + a.corta)
    || (a.codigo || a.nombre).localeCompare(b.codigo || b.nombre, "es", { numeric: true })
  ));
  const total = distritos.reduce((suma, fila) => {
    for (const clave of ["casos", "enManzana", "hasta150", "de150a300", "mas300", "impreciso", "sinGps", "sinCruce", "corta", "muyCorta"] as const) {
      suma[clave] += fila[clave];
    }
    return suma;
  }, filaVacia("Total"));

  return {
    disponible: filas.length > 0,
    distancia: histograma(distancias, CORTES_DE_DISTANCIA, "m", (desde) => (desde >= 300 ? "lejos" : desde >= 150 ? "revision" : undefined)),
    duracion: histograma(duraciones, tramosDeDuracion(cortes), "min", (desde) => (
      desde < cortes.muyCorta / 60 ? "muy-corta" : desde < cortes.umbral / 60 ? "corta" : undefined
    )),
    distritos,
    encuestadores,
    total,
    sinDistrito,
    fuera,
    cortes,
  };
}
