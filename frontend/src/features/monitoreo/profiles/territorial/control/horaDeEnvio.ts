import { horaDeCaso } from "../recorrido/modeloRecorrido";

/**
 * Fecha y hora de envío de un formulario en hora de Lima (UTC−5, sin horario de
 * verano). El motor publica `submission_time` como instante con zona
 * ("2026-06-23T21:21:04Z") y `submission_hour` en 12 horas ("04:21pm"): cortar
 * los cinco primeros caracteres de la segunda daba las 04:21 para un
 * formulario de las 16:21 y ponía la tarde antes que la mañana.
 *
 * Orden de lectura: el instante con zona (`submission_time`, luego
 * `submission_datetime`), pasado a Lima; si no hay zona, la hora con su am/pm;
 * si tampoco, la hora que traiga el texto tal cual.
 */

export type EnvioEnLima = {
  /** "2026-06-23"; vacío si no se reconoce. */
  fechaIso: string;
  /** "16:21"; vacío si no se reconoce. */
  hora: string;
  /** "16:21:04": clave de orden dentro del día. */
  clave: string;
};

const LIMA_MS = -5 * 3600 * 1000;
const CON_ZONA = /^\d{4}-\d{2}-\d{2}[T ]\d{1,2}:\d{2}(?::\d{2}(?:\.\d+)?)?\s*(?:Z|[+-]\d{2}:?\d{2})$/i;

const dos = (n: number) => String(n).padStart(2, "0");
const texto = (valor: unknown) => String(valor ?? "").trim();

/** Un instante con zona pasado a Lima, o `null` si el texto no trae zona. */
export function instanteEnLima(valor: unknown): EnvioEnLima | null {
  const crudo = texto(valor);
  if (!CON_ZONA.test(crudo)) return null;
  const ms = Date.parse(crudo.replace(" ", "T").replace(/([+-]\d{2})(\d{2})$/, "$1:$2"));
  if (!Number.isFinite(ms)) return null;
  const d = new Date(ms + LIMA_MS);
  const hora = `${dos(d.getUTCHours())}:${dos(d.getUTCMinutes())}`;
  return {
    fechaIso: `${d.getUTCFullYear()}-${dos(d.getUTCMonth() + 1)}-${dos(d.getUTCDate())}`,
    hora,
    clave: `${hora}:${dos(d.getUTCSeconds())}`,
  };
}

/** "16:21" desde "04:21pm", "4:21 p. m." o "16:21:04"; vacío si no hay hora. */
function horaDeTexto(valor: unknown): string {
  const crudo = texto(valor);
  return horaDeCaso(crudo) || horaDeCaso(crudo.match(/(\d{1,2}:\d{2}(?::\d{2})?\s*(?:am|pm|a\.\s?m\.|p\.\s?m\.)?)/i)?.[1] ?? "");
}

export function envioEnLima(fila: {
  submission_time?: unknown;
  submission_datetime?: unknown;
  submission_hour?: unknown;
  submission_date_iso?: unknown;
  submission_date?: unknown;
}): EnvioEnLima {
  const instante = instanteEnLima(fila.submission_time) ?? instanteEnLima(fila.submission_datetime);
  if (instante) return instante;
  const fechaIso = texto(fila.submission_date_iso) || (texto(fila.submission_time).match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? "");
  const hora = horaDeTexto(fila.submission_hour) || horaDeTexto(fila.submission_datetime) || horaDeTexto(fila.submission_time);
  const segundos = texto(fila.submission_time).match(/\d{1,2}:\d{2}:(\d{2})/)?.[1] ?? "00";
  return { fechaIso, hora, clave: hora ? `${hora}:${segundos}` : "" };
}
