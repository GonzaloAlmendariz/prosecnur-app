// Las filas de «Salidas del corte», iguales en los cuatro modos de Monitoreo (estándar de Salidas, 4 nov 2026,
// decidido por coordinación a pedido de Gonzalo: «¿no se pueden estandarizar en el mejor?»). Se derivan de lo
// mismo que lee el motor de salidas (`useMotorDeSalidas`): el corte, su readiness y las dos últimas
// publicaciones del Sheets. No calculan nada que el motor no sepa.

import type { ReactNode } from "react";

import type { MonitoreoLastSheetsPublication } from "../../../../api/monitoreo";
import type { ChromeStatusTone } from "../../../../components/ModuleCommandBar";
import { readinessDeSalidas, type MonitoreoCorte } from "../../corte/corteContract";
import { PDF_POR_FAMILIA } from "../motorDeSalidasModelo";

export type FamiliaDeSalidas = keyof typeof PDF_POR_FAMILIA;

export type ClaveDeSalida = "pdf-cliente" | "pdf-produccion" | "sheets-cliente" | "sheets-interno" | "base-final";

export type FilaDeSalida = {
  clave: ClaveDeSalida | string;
  titulo: string;
  estado: string;
  tono: ChromeStatusTone;
  detalle: string;
};

const PDF_CLIENTE: Record<FamiliaDeSalidas, string> = {
  acreditacion: "PDF ejecutivo",
  territorial: "PDF de avance territorial",
  telefonico: "PDF de avance telefónico",
  aulas: "PDF de avance",
};

const PRODUCCION: Record<FamiliaDeSalidas, string> = {
  acreditacion: "por responsable o recopilador",
  territorial: "por encuestador",
  telefonico: "por responsable, con sus estados de llamada",
  aulas: "por aplicador",
};

/** «02/07»: día y mes con dos dígitos (el `toLocaleDateString` de es-PE los recorta a «2/7»). */
function fecha(iso?: string): string {
  const d = iso ? new Date(iso) : null;
  if (!d || Number.isNaN(d.getTime())) return "";
  const dos = (n: number) => String(n).padStart(2, "0");
  return `${dos(d.getDate())}/${dos(d.getMonth() + 1)}`;
}

function filaDeSheets(clave: ClaveDeSalida, titulo: string, publicacion: MonitoreoLastSheetsPublication | null | undefined, puede: boolean, quien: string): FilaDeSalida {
  if (publicacion?.spreadsheet_id) {
    const cuando = fecha(publicacion.updated_at);
    return {
      clave, titulo,
      estado: cuando ? `Publicada el ${cuando}` : "Publicada",
      tono: "success",
      detalle: `${quien}. Se actualiza con la revisión de cambios antes de escribir.`,
    };
  }
  return {
    clave, titulo,
    estado: puede ? "Sin publicar" : "Bloqueada",
    tono: puede ? "neutral" : "warn",
    detalle: `${quien}. Todavía no tiene destino publicado.`,
  };
}

export function filasDeSalidas({ familia, corte, clientSheets, internalSheets }: {
  familia: FamiliaDeSalidas;
  corte: MonitoreoCorte;
  clientSheets?: MonitoreoLastSheetsPublication | null;
  internalSheets?: MonitoreoLastSheetsPublication | null;
}): FilaDeSalida[] {
  const readiness = readinessDeSalidas(corte);
  const puede = readiness.puedePublicarCliente;
  const conCorte = corte.hasSnapshot;
  const pdf = PDF_POR_FAMILIA[familia];
  const filas: FilaDeSalida[] = [];
  if (pdf.client) {
    filas.push({
      clave: "pdf-cliente",
      titulo: PDF_CLIENTE[familia],
      estado: puede ? "Listo para generar" : "Bloqueado",
      tono: puede ? "info" : "warn",
      detalle: puede ? "El avance del corte vigente, como lo recibe el cliente." : (readiness.bloqueos[0]?.mensaje ?? "El corte todavía no puede salir a cliente."),
    });
  }
  if (pdf.production) {
    filas.push({
      clave: "pdf-produccion",
      titulo: "Producción",
      estado: conCorte ? "Disponible" : "Sin corte",
      tono: conCorte ? "neutral" : "warn",
      detalle: `Para el equipo: respuestas del corte ${PRODUCCION[familia]}.`,
    });
  }
  filas.push(filaDeSheets("sheets-cliente", "Sheets del cliente", clientSheets, puede, "Tablas ejecutivas, sin trazabilidad sensible"));
  filas.push(filaDeSheets("sheets-interno", "Sheets interno", internalSheets, conCorte, "Tablas del equipo con los datos operativos completos"));
  filas.push({
    clave: "base-final",
    titulo: "Base final",
    estado: conCorte ? "Disponible" : "Sin corte",
    tono: conCorte ? "neutral" : "warn",
    detalle: "La base del corte para Procesamiento, con su paquete.",
  });
  return filas;
}

/** Lo que muestra "Así se verá" para una salida: su contenido y a quién llega ("lo que recibe el equipo"). */
export type VistaDeSalida = { bajada: string; contenido: ReactNode };

/**
 * La salida elegida: la del `foco` si es una de la lista; si no (sin foco, o un foco de otra vista que quedó en la
 * dirección), la primera. Sin filas, ninguna.
 */
export function filaElegida(claves: readonly string[], foco: string | null | undefined): string | null {
  if (!claves.length) return null;
  return foco && claves.includes(foco) ? foco : claves[0];
}

/** Las pestañas que escribió la última publicación del Sheets, sin repetir. */
export function pestanasPublicadas(publicacion: MonitoreoLastSheetsPublication | null | undefined): string[] {
  if (!publicacion?.spreadsheet_id) return [];
  return [...new Set([...(publicacion.tabs ?? []), ...(publicacion.controlled_tabs ?? [])].map((t) => String(t).trim()).filter(Boolean))];
}

/** A quién llega cada salida, para la bajada del panel de la salida elegida. */
export function bajadaDeSalida(clave: string): string {
  if (clave === "pdf-cliente" || clave === "sheets-cliente") return "lo que recibe el cliente";
  if (clave === "base-final") return "lo que recibe Procesamiento";
  return "lo que recibe el equipo";
}
