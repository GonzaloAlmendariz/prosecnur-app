import type { MonitoreoState, MonitoreoTerritorialDashboard } from "../../../../../api/client";
import type { MonitoreoWorkbenchRailTab } from "../../../components/MonitoreoWorkbenchRail";
import { corteTerritorial } from "../../../corte/corteAdapters";
import { estadoVisual, readinessDeSalidas } from "../../../corte/corteContract";
import { MONITOREO_PESTANAS } from "../../../../../lib/navegacion/catalogos/monitoreo";
import { fmt } from "../rotulos";
import type { SeccionTerritorial } from "./direccionTerritorial";

/**
 * ¿El proyecto declara el parte de ocurrencias de campo? En ACNUR es parte del
 * protocolo (procedimientos respondidos) y siempre está; para otros clientes
 * depende de `field_occurrences.enabled`. Sin capacidad, las dos pestañas no
 * existen ni reservan espacio (E4).
 */
export function tieneOcurrencias(state: MonitoreoState | null): boolean {
  const fo = (state?.config?.territorial as { field_occurrences?: { enabled?: boolean; source_id?: string; asset_uid?: string } } | undefined)?.field_occurrences;
  if (!fo) return false;
  if (fo.enabled === false) return false;
  return Boolean(fo.enabled || fo.source_id || fo.asset_uid);
}

const CONDICIONALES_DE_OCURRENCIAS = new Set(["ocurrencias", "reportes"]);

/** Las pestañas que el catálogo declara para la sección y existen en este proyecto. */
export function pestanasDisponibles(seccion: SeccionTerritorial, state: MonitoreoState | null) {
  const conOcurrencias = tieneOcurrencias(state);
  return MONITOREO_PESTANAS.territorial[seccion].filter((tab) => (
    seccion !== "control" || conOcurrencias || !CONDICIONALES_DE_OCURRENCIAS.has(tab.key)
  ));
}

/**
 * El rail de una sección. Nombre e ícono salen del catálogo; la insignia y el
 * estado, del mismo corte que pinta la pestaña, para que el rail no cuente
 * distinto que la vista.
 *
 * W16 (16 nov 2026): el detalle del catálogo ("Qué reviso hoy y qué decido")
 * no viaja al rail. El rail lo ponía en el nombre accesible y en el tooltip
 * ("Bandeja. Qué reviso hoy y qué decido"), una paráfrasis de la pestaña; el
 * nombre accesible es el de la pestaña y, si lo hay, su contador y su estado.
 */
export function pestanasDelRail(
  seccion: SeccionTerritorial,
  state: MonitoreoState | null,
  reports: MonitoreoTerritorialDashboard | null,
): MonitoreoWorkbenchRailTab[] {
  return pestanasDisponibles(seccion, state).map((tab) => ({
    key: tab.key,
    label: tab.label,
    detail: "",
    icon: tab.icon,
    ...(seccion === "avance" ? estadoDeAvance(tab.key, state, reports) : {}),
  }));
}

function estadoDeAvance(
  pestana: string,
  state: MonitoreoState | null,
  reports: MonitoreoTerritorialDashboard | null,
): Pick<MonitoreoWorkbenchRailTab, "badge" | "estado"> {
  const corte = corteTerritorial(state, reports);
  const evaluado = corte.oficial != null;
  if (pestana === "salidas") {
    const readiness = readinessDeSalidas(corte);
    return { estado: readiness.estado, badge: readiness.bloqueos.length ? fmt(readiness.bloqueos.length) : undefined };
  }
  if (pestana === "faltante") {
    const resumen = reports?.route_quota_progress?.ump_summary;
    const pendientes = Number(resumen?.pending ?? 0) + Number(resumen?.partial ?? 0);
    return {
      estado: estadoVisual({ configurado: Boolean(reports?.route_quota_progress?.configured), evaluado: Boolean(resumen), completo: pendientes === 0 }),
      badge: pendientes ? fmt(pendientes) : undefined,
    };
  }
  return { estado: estadoVisual({ configurado: Boolean(state?.has_snapshot), evaluado, completo: evaluado && corte.brecha === 0 }) };
}

/**
 * Grupos de Control (§1): Calidad, Ocurrencias y Correcciones. La sobrelínea
 * de la cabecera dice "Control › Calidad", la misma forma que Telefónico y
 * Acreditación (W16: "Control, calidad" unía dos datos con coma), y el rail
 * pone un divisor antes del primero de cada grupo.
 */
/*
 * N55: el grupo nunca se llama como una de sus pestañas (Señales se titula
 * "Calidad"; Ocurrencias, igual que su grupo), para que todas las de Control lleven "Control › Grupo" sin eco.
 * Como "Llamadas" en el telefónico, el grupo nombra la operación.
 */
const GRUPOS_DE_CONTROL: Record<string, string> = {
  bandeja: "Entrevistas",
  senales: "Entrevistas",
  recorrido: "Entrevistas",
  equipo: "Entrevistas",
  ocurrencias: "Partes de campo",
  reportes: "Partes de campo",
  subsanaciones: "Correcciones",
  anulaciones: "Correcciones",
  conciliacion: "Correcciones",
};

const NOMBRE_DE_SECCION: Record<SeccionTerritorial, string> = {
  insumos: "Insumos",
  modelo: "Modelo",
  control: "Control",
  avance: "Avance",
};

export function antetituloDePestana(seccion: SeccionTerritorial, pestana: string): string {
  const grupo = seccion === "control" ? GRUPOS_DE_CONTROL[pestana] : undefined;
  return grupo ? `${NOMBRE_DE_SECCION[seccion]} › ${grupo}` : NOMBRE_DE_SECCION[seccion];
}

/**
 * El antetítulo que se pinta sobre un título: si el grupo repite el título
 * ("Control › Calidad" sobre "Calidad"), queda solo la sección. Lo mismo
 * dicho dos veces a dos dedos no orienta (auditoría estética N15, 09-12).
 */
export function antetituloSinEco(antetitulo: string, titulo: string): string {
  const partes = antetitulo.split(" › ");
  const ultimo = partes[partes.length - 1] ?? "";
  if (partes.length > 1 && ultimo.trim().toLocaleLowerCase("es") === titulo.trim().toLocaleLowerCase("es")) {
    return partes.slice(0, -1).join(" › ");
  }
  return antetitulo;
}

/** ¿Hay pestañas cortadas arriba o abajo del rail? Con 1 px de tolerancia por el redondeo del zoom. */
export function bordesConMas(lista: { scrollTop: number; scrollHeight: number; clientHeight: number }): { arriba: boolean; abajo: boolean } {
  return {
    arriba: lista.scrollTop > 1,
    abajo: lista.scrollTop + lista.clientHeight < lista.scrollHeight - 1,
  };
}

/** Cómo el rail lleva la pestaña activa a la vista (W10): lo mínimo, suave salvo con movimiento reducido. */
export function opcionesParaLlevarALaVista(movimientoReducido: boolean): ScrollIntoViewOptions {
  return { block: "nearest", inline: "nearest", behavior: movimientoReducido ? "auto" : "smooth" };
}
