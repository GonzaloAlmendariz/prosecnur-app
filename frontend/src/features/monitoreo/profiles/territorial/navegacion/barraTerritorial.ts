import { normalizeTerritorialCuotasCabecera, type MonitoreoTerritorialDashboard } from "../../../../../api/client";
import type { EstadoDelModo } from "../../../shell/BarraDelModo";
import type { MetricaDeSeccion } from "../../../shell/metricaDeSeccion";
import { casosEnObservacion } from "../control/bandejaModel";
import { fueraDelFiltroDeEdad } from "../avance/fueraDelFiltroDeEdad";
import { fmt, pctEntero } from "../rotulos";

/**
 * Lo que la barra del modo territorial dice en todas las pestañas (§0): CORTE,
 * la píldora de estado y las insignias de Control y Avance. Una sola lectura
 * de avance en todo el modo (L20): `advance$validas / advance$meta`.
 */

/** «09/07/26 07:24», en la hora local, sin la coma del locale. */
export function corteCorto(valor: string | null | undefined): string {
  const texto = String(valor ?? "").trim();
  if (!texto) return "";
  const fecha = new Date(texto);
  if (Number.isNaN(fecha.getTime())) return texto;
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${dos(fecha.getDate())}/${dos(fecha.getMonth() + 1)}/${dos(fecha.getFullYear() % 100)} ${dos(fecha.getHours())}:${dos(fecha.getMinutes())}`;
}

export function estadoDelModo({
  actualizando,
  cargando,
  hayEstado,
  error,
}: {
  actualizando: boolean;
  cargando: boolean;
  hayEstado: boolean;
  error: string;
}): EstadoDelModo {
  if (actualizando) return { clave: "actualizando" };
  if (error) return { clave: "fallo", detalle: error };
  if (!hayEstado || cargando) return { clave: "preparando" };
  return { clave: "al-dia" };
}

/** `fueraDelFiltro`: la frase de las encuestas que el filtro de edad del envío deja fuera (Z21), si hay. */
export type LecturaDelAvance = { cuentan: number; meta: number; fueraDelFiltro?: string; sinCuota?: number; faltan?: number } | null;

/** La única lectura de avance del modo, del corte de avance del motor. */
export function lecturaDelAvance(reports: MonitoreoTerritorialDashboard | null | undefined): LecturaDelAvance {
  // Z23: con envío por cuotas la cabecera del motor manda; sin cuota y faltan van aparte de lo que cuenta.
  const cabecera = normalizeTerritorialCuotasCabecera(reports?.advance?.cuotas_cabecera);
  const cuentan = cabecera ? cabecera.cuentanParaLaMeta : Number(reports?.advance?.validas);
  const meta = cabecera ? cabecera.meta : Number(reports?.advance?.meta);
  if (!Number.isFinite(cuentan) || !Number.isFinite(meta) || meta <= 0) return null;
  const filtro = fueraDelFiltroDeEdad(reports)?.frase;
  return {
    cuentan,
    meta,
    ...(filtro ? { fueraDelFiltro: filtro } : {}),
    ...(cabecera ? { sinCuota: cabecera.sinCuota, faltan: cabecera.faltan } : {}),
  };
}

/**
 * Casos en observación (insignia de Control), del corte de consultas. Es la
 * misma función que "Casos en observación" de Control › Bandeja y la misma
 * máscara que `advance$observacion`: las UMP iniciadas incompletas no cuentan.
 */
export function casosEnBandeja(reports: MonitoreoTerritorialDashboard | null | undefined): number | null {
  if (!reports || reports.report_scope !== "queries_summary" && reports.report_scope !== "full") return null;
  return casosEnObservacion(reports);
}

/**
 * Insignias de las píldoras: casos en bandeja en Control y avance en Avance.
 * El avance lleva su base (L20): los casos que cuentan y la meta, el mismo par
 * de Avance › Resumen. A 1024 la insignia entera cede, como en los otros modos
 * (`barraDelModo.css`), y la base sigue en el `title` y el nombre accesible.
 */
export function insigniasDelModo(
  avance: LecturaDelAvance,
  bandeja: number | null,
): Partial<Record<"control" | "avance", MetricaDeSeccion>> {
  const insignias: Partial<Record<"control" | "avance", MetricaDeSeccion>> = {};
  if (bandeja != null && bandeja > 0) insignias.control = fmt(bandeja);
  if (avance) {
    insignias.avance = {
      valor: pctEntero(avance.cuentan, avance.meta),
      base: `${fmt(avance.cuentan)}/${fmt(avance.meta)}`,
      lectura: [
        `${fmt(avance.cuentan)} casos que cuentan de una meta de ${fmt(avance.meta)}`,
        avance.faltan != null ? `faltan ${fmt(avance.faltan)} en las celdas de cuota` : "",
        avance.sinCuota ? `${fmt(avance.sinCuota)} sin cuota` : "",
        avance.fueraDelFiltro ?? "",
      ].filter(Boolean).join("; "),
    };
  }
  return insignias;
}
