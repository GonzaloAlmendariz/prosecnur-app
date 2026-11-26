// El catálogo de una plataforma (SurveyMonkey o KoboToolbox) en "Agregar base":
// qué dice cada plataforma de sus fuentes, el filtro de lo leído y las fechas.

import { formatoConteo, formatoConteoDe } from "../../../lib/formatoNumero";
import type { CargaPlatformProvider } from "../../../api/client";
import type { ItemCatalogo } from "../plataforma/modeloPlataforma";

/** Cómo se llama una fuente en cada plataforma. */
export const FUENTE_DE: Record<CargaPlatformProvider, { una: string; singular: string; plural: string; paso: string }> = {
  surveymonkey: { una: "una encuesta", singular: "encuesta", plural: "encuestas", paso: "Encuesta" },
  kobo: { una: "un proyecto", singular: "proyecto", plural: "proyectos", paso: "Proyecto" },
};

function plano(texto: string): string {
  return texto.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

/** Las fuentes cuyo nombre, apodo o identificador trae todas las palabras buscadas, sin mirar tildes ni mayúsculas. */
export function filtrarCatalogo(items: readonly ItemCatalogo[], busqueda: string): ItemCatalogo[] {
  const palabras = plano(busqueda).split(/\s+/).filter(Boolean);
  if (palabras.length === 0) return [...items];
  return items.filter((item) => {
    const donde = plano(`${item.titulo} ${item.alias ?? ""} ${item.id}`);
    return palabras.every((p) => donde.includes(p));
  });
}

/** "36 encuestas"; con filtro, "4 de 36 encuestas". */
export function conteoDelCatalogo(provider: CargaPlatformProvider, visibles: number, total: number): string {
  const { singular, plural } = FUENTE_DE[provider];
  return visibles === total
    ? formatoConteoDe(total, singular, plural)
    : `${formatoConteo(visibles)} de ${formatoConteoDe(total, singular, plural)}`;
}

/** "Modificada el 12 oct. 2026"; vacío si la plataforma no da la fecha. */
export function modificadoEl(provider: CargaPlatformProvider, fecha: string | null): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fecha ?? "");
  if (!m) return "";
  // Solo el día, sin zona horaria: "2026-02-01" no se vuelve 31 de enero.
  const dia = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const texto = dia.toLocaleDateString("es-PE", { day: "numeric", month: "short", year: "numeric" });
  return `${provider === "kobo" ? "Modificado" : "Modificada"} el ${texto}`;
}

/** Cuántas respuestas tiene la fuente, si la plataforma lo dice. */
export function respuestasDe(item: ItemCatalogo): string {
  return item.respuestas === null ? "" : formatoConteoDe(item.respuestas, "respuesta");
}
