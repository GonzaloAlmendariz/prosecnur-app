// Lo que cambia en una campaña cuando Monitoreo ya leyó entrevistas o llamadas: las etapas anteriores al campo se
// proponen para cerrar. Cerrarlas es una marca: no bloquea la edición y se
// reabren desde el menú de la campaña.

import type { CampanaMaterial, CampoDeCampana } from "../../../api/materialCampanas";
import { formatoConteo, formatoDecimalFijo } from "../../../lib/formatoNumero";
import { etapasCerradasDe } from "./etapasDeMaterial";
import { ETAPAS, type Etapa } from "./etapas";

const ANTES_DEL_CAMPO: readonly Etapa[] = ETAPAS.slice(0, ETAPAS.indexOf("seguimiento"));

/** Las etapas anteriores al campo que siguen abiertas con el campo empezado. Archivada, sin campo o sin registro: ninguna. */
export function etapasPorCerrar(c: Pick<CampanaMaterial, "tipo" | "archived" | "en_campo" | "secciones_cerradas">): Etapa[] {
  const cerradas = etapasCerradasDe(c);
  if (c.archived || !c.en_campo || !cerradas) return [];
  return ANTES_DEL_CAMPO.filter((e) => !cerradas.includes(e));
}

/** Qué cuenta la cifra del campo, para el renglón de detalle. */
export const UNIDAD_DEL_CAMPO: Readonly<Record<CampoDeCampana["unidad"], string>> = {
  entrevistas: "Entrevistas", llamadas: "Casos con llamada", respuestas: "Respuestas",
};

/** "498 de 800 (62.3 %)", o solo el conteo sin meta o con la meta ya pasada. La unidad va en `UNIDAD_DEL_CAMPO`. */
export function cifraDelCampo({ actual, total }: Pick<CampoDeCampana, "actual" | "total">): string {
  if (!(total > 0) || actual > total) return formatoConteo(actual);
  return `${formatoConteo(actual)} de ${formatoConteo(total)} (${formatoDecimalFijo((100 * actual) / total, 1)} %)`;
}
