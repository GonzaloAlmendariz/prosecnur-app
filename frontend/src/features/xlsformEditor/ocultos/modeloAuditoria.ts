// Campos de auditoría (decisión de Gonzalo, 2026-12-02): los llena el dispositivo y sirven para revisar la entrevista,
// no para analizar opiniones. Inicio y fin son el control de tiempo: con los dos se calcula la duración; con uno solo
// no se puede. La georreferencia al abrir dice dónde se hizo la entrevista en un estudio territorial.

import { insertRecord, rowToRecord } from "../parsing/sheetUtils";
import type { XlsformEditorSheet } from "../types";

export const EXPLICACION_AUDITORIA: Readonly<Record<string, string>> = {
  start: "Fecha y hora en que se abre el formulario. Con el fin, da la duración de la entrevista.",
  end: "Fecha y hora en que se guarda la respuesta. Con el inicio, da la duración de la entrevista.",
  today: "Día en que se hace la entrevista, sin la hora.",
  deviceid: "Identificador del teléfono o la tableta. Sirve para saber qué equipo levantó cada respuesta.",
  username: "Usuario con que se ingresó a la aplicación de campo. Sirve para saber quién levantó cada respuesta.",
  "start-geopoint": "Punto GPS donde se abre el formulario. En un estudio territorial confirma dónde se hizo la entrevista.",
  audit: "Registro de cuánto tiempo se pasó en cada pregunta. Se descarga aparte, como archivo, desde la plataforma.",
  phonenumber: "Número del teléfono, si el equipo lo informa.",
  simserial: "Serie del chip del teléfono, si el equipo la informa.",
  subscriberid: "Suscriptor del chip del teléfono, si el equipo lo informa.",
};

/** Nombre del cálculo de duración que se agrega. */
export const CODIGO_DURACION = "duracion_min";

const tipo = (survey: XlsformEditorSheet, i: number) => (rowToRecord(survey, i).type ?? "").trim().split(/\s+/)[0] ?? "";
const nombre = (survey: XlsformEditorSheet, i: number) => (rowToRecord(survey, i).name ?? "").trim();

export type ControlDeTiempo = {
  inicio: string | null;
  fin: string | null;
  /** Fila del cálculo que ya mide la duración con esos dos campos, o null. */
  duracion: number | null;
};

/** Qué hay del control de tiempo: el nombre de inicio y de fin y si ya hay un cálculo de duración con ellos. */
export function controlDeTiempo(survey: XlsformEditorSheet): ControlDeTiempo {
  let inicio: string | null = null;
  let fin: string | null = null;
  for (let i = 0; i < survey.rows.length; i++) {
    if (inicio == null && tipo(survey, i) === "start") inicio = nombre(survey, i);
    if (fin == null && tipo(survey, i) === "end") fin = nombre(survey, i);
  }
  let duracion: number | null = null;
  if (inicio && fin) {
    for (let i = 0; i < survey.rows.length; i++) {
      const c = rowToRecord(survey, i).calculation ?? "";
      if (tipo(survey, i) === "calculate" && c.includes(`\${${inicio}}`) && c.includes(`\${${fin}}`)) {
        duracion = i;
        break;
      }
    }
  }
  return { inicio, fin, duracion };
}

/** Fórmula de la duración en minutos, con un decimal. */
export function formulaDuracion(inicio: string, fin: string): string {
  return `round((decimal-date-time(\${${fin}}) - decimal-date-time(\${${inicio}})) * 1440, 1)`;
}

/** Agrega el cálculo de la duración después del bloque de campos de auditoría. Devuelve su fila, o null si no se pudo. */
export function agregarDuracion(survey: XlsformEditorSheet): number | null {
  const ctl = controlDeTiempo(survey);
  if (!ctl.inicio || !ctl.fin) return null;
  if (ctl.duracion != null) return ctl.duracion;
  const usados = new Set(survey.rows.map((_, i) => nombre(survey, i)));
  let name = CODIGO_DURACION;
  for (let k = 2; usados.has(name); k++) name = `${CODIGO_DURACION}_${k}`;
  let indice = 0;
  for (let i = 0; i < survey.rows.length; i++) {
    const t = tipo(survey, i);
    if (t === "start" || t === "end") indice = i + 1;
  }
  insertRecord(survey, indice, { type: "calculate", name, label: "Duración de la entrevista (minutos)", calculation: formulaDuracion(ctl.inicio, ctl.fin) });
  return indice;
}
