/**
 * Territorial, Calidad › Duración por encuestador: lo que el perfil agrega a la vista común
 * (`core/calidadDuracion/DuracionPorResponsable.tsx`). Cada caso lleva su distrito, UMP y GPS, y el tablero de cada
 * encuestador suma su GPS frente al equipo, sobre la misma base de Señales (efectiva y válida).
 */
import type { ReactNode } from "react";

import type { MonitoreoTerritorialDashboard, TerritorialResponseAuditRow } from "../../../../../api/client";
import { formatoDecimal } from "../../../../../lib/formatoNumero";
import type { ColumnaDelCaso } from "../../../core/calidadDuracion/DuracionPorResponsable";
import { fmt, nombreDeDistrito, numeroDeUmp } from "../rotulos";
import { cuentaEnDuracion, ROTULO_DE_GPS } from "./duracionModel";

/** A más de 150 m de su manzana: lo que el GPS deja para revisar. */
const GPS_LEJOS = new Set(["geo_revision", "geo_no_defendible"]);
/** Con un GPS que se pudo medir contra la manzana. El impreciso se midió, pero su precisión no deja juzgarlo lejos. */
const GPS_MEDIDO = new Set(["geo_ok", "geo_cerca", "geo_revision", "geo_no_defendible", "geo_impreciso"]);

const pct = (parte: number, base: number) => (base > 0 ? `${formatoDecimal((100 * parte) / base, 1)} %` : "0 %");

function filasDeLaBase(reports: MonitoreoTerritorialDashboard | null): TerritorialResponseAuditRow[] {
  return (reports?.response_audit ?? []).filter(cuentaEnDuracion);
}

/** Distrito, UMP y GPS de cada caso, cruzados por el ID de la respuesta. */
export function columnasTerritoriales(reports: MonitoreoTerritorialDashboard | null): ColumnaDelCaso[] {
  const porId = new Map<string, TerritorialResponseAuditRow>();
  for (const fila of reports?.response_audit ?? []) {
    const id = String(fila.response_id ?? "").trim();
    if (id) porId.set(id, fila);
  }
  const de = (responseId: string) => porId.get(responseId.trim());
  return [
    { titulo: "Distrito", valor: (caso) => nombreDeDistrito(de(caso.responseId)?.distrito || de(caso.responseId)?.advance_block_distrito) || "Sin dato" },
    { titulo: "UMP", valor: (caso) => numeroDeUmp(de(caso.responseId)?.advance_block_ump || de(caso.responseId)?.declared_ump_normalized) || "Sin dato" },
    { titulo: "GPS", valor: (caso) => ROTULO_DE_GPS[String(de(caso.responseId)?.geo_estado)] ?? "Sin GPS" },
  ];
}

/** El GPS del encuestador frente al equipo: cuántas efectivas quedan a más de 150 m de su manzana. */
export function gpsPorEncuestador(reports: MonitoreoTerritorialDashboard | null): (responsable: string) => ReactNode {
  const base = filasDeLaBase(reports);
  const medidas = base.filter((fila) => GPS_MEDIDO.has(String(fila.geo_estado)));
  const lejosEquipo = medidas.filter((fila) => GPS_LEJOS.has(String(fila.geo_estado))).length;
  const porResponsable = new Map<string, { medidas: number; lejos: number; imprecisos: number; sinGps: number }>();
  for (const fila of base) {
    const clave = String(fila.responsible_display ?? "").trim() || "Sin responsable";
    const grupo = porResponsable.get(clave) ?? { medidas: 0, lejos: 0, imprecisos: 0, sinGps: 0 };
    const estado = String(fila.geo_estado);
    if (GPS_MEDIDO.has(estado)) grupo.medidas += 1;
    else grupo.sinGps += 1;
    if (GPS_LEJOS.has(estado)) grupo.lejos += 1;
    if (estado === "geo_impreciso") grupo.imprecisos += 1;
    porResponsable.set(clave, grupo);
  }
  return (responsable) => {
    const grupo = porResponsable.get(responsable);
    if (!grupo) return null;
    return (
      <li>
        <span>GPS a más de 150 m de la manzana</span>
        <b>{`${fmt(grupo.lejos)} (${pct(grupo.lejos, grupo.medidas)})`}</b>
        <small>{`De ${fmt(grupo.medidas)} con GPS. Equipo: ${pct(lejosEquipo, medidas.length)}${grupo.imprecisos ? `; ${fmt(grupo.imprecisos)} con GPS impreciso` : ""}${grupo.sinGps ? `; ${fmt(grupo.sinGps)} sin GPS que cruzar` : ""}`}</small>
      </li>
    );
  };
}
