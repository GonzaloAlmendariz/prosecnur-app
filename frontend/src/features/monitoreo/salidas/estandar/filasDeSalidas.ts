// Las filas de «Salidas del corte», iguales en los cuatro modos de Monitoreo (estándar de Salidas, 4 nov 2026,
// decidido por coordinación a pedido de Gonzalo: «¿no se pueden estandarizar en el mejor?»). Se derivan de lo
// mismo que lee el motor de salidas (`useMotorDeSalidas`): el corte, su readiness y las dos últimas
// publicaciones del Sheets. No calculan nada que el motor no sepa.

import type { ReactNode } from "react";

import type { MonitoreoLastSheetsPublication } from "../../../../api/monitoreo";
import type { ChromeStatusTone } from "../../../../components/ModuleCommandBar";
import { readinessDeSalidas, type MonitoreoCorte } from "../../corte/corteContract";
import { PDF_POR_FAMILIA } from "../motorDeSalidasModelo";
import { diaYMesDeLima } from "../../core/barraComun";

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

function filaDeSheets(clave: ClaveDeSalida, titulo: string, publicacion: MonitoreoLastSheetsPublication | null | undefined, puede: boolean, quien: string): FilaDeSalida {
  if (publicacion?.spreadsheet_id) {
    // En hora de Lima, como el corte de la barra y la hoja del cliente (no la del equipo).
    const cuando = diaYMesDeLima(publicacion.updated_at);
    return {
      clave, titulo,
      // "el Sheets", como en el resto de la app: concuerda en masculino con "Bloqueado" del PDF.
      estado: cuando ? `Publicado el ${cuando}` : "Publicado",
      tono: "success",
      detalle: `${quien}. Se actualiza con la revisión de cambios antes de escribir.`,
    };
  }
  return {
    clave, titulo,
    estado: puede ? "Sin publicar" : "Bloqueado",
    tono: puede ? "neutral" : "warn",
    detalle: `${quien}. Falta elegir la hoja de cálculo de destino.`,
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
      detalle: puede ? "Avance del corte vigente para el cliente." : (readiness.bloqueos[0]?.mensaje ?? "El corte todavía no puede salir a cliente."),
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

/** El panel de una salida: su destino ("Destino: equipo") y su vista previa. */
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

/** A quién llega cada salida, para la bajada del panel de la salida elegida: "Destino: cliente". */
export function bajadaDeSalida(clave: string): string {
  if (clave === "pdf-cliente" || clave === "sheets-cliente") return "Destino: cliente";
  if (clave === "base-final") return "Destino: Procesamiento";
  return "Destino: equipo";
}

/**
 * Con la portada en una columna (banda angosta) el panel de la salida elegida queda bajo la lista: elegir una fila
 * no cambiaba nada a la vista. Se lleva el panel a la vista sólo si su título no asoma en la ventana (se deja un
 * margen para que no cuente un borde de pocos píxeles); con las dos columnas ya está a la vista y no se mueve nada.
 */
export function panelFueraDeLaVista(topDelPanel: number, altoDeLaVentana: number, margen = 96): boolean {
  return topDelPanel > altoDeLaVentana - margen;
}
