// La etapa de una campaña según lo que Monitoreo ya leyó del campo: con entrevistas o llamadas, la campaña está en
// Seguimiento y las etapas anteriores se proponen para cerrar. Cerrarlas es una marca: no bloquea la edición y se
// reabren desde el menú de la campaña.

import type { CampanaMaterial, CampoDeCampana } from "../../../api/materialCampanas";
import { fechaCorta } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { etapasCerradasDe } from "./etapasDeMaterial";
import { ETAPAS, type Etapa } from "./etapas";

const ANTES_DEL_CAMPO: readonly Etapa[] = ETAPAS.slice(0, ETAPAS.indexOf("seguimiento"));

/** Las etapas anteriores al campo que siguen abiertas con el campo empezado. Archivada, sin campo o sin registro: ninguna. */
export function etapasPorCerrar(c: Pick<CampanaMaterial, "tipo" | "archived" | "en_campo" | "secciones_cerradas">): Etapa[] {
  const cerradas = etapasCerradasDe(c);
  if (c.archived || !c.en_campo || !cerradas) return [];
  return ANTES_DEL_CAMPO.filter((e) => !cerradas.includes(e));
}

/** La etapa vigente con el campo empezado: Seguimiento, o Cierre si Seguimiento ya se cerró. */
export function etapaVigente(c: Pick<CampanaMaterial, "tipo" | "archived" | "en_campo" | "secciones_cerradas">): Etapa | null {
  if (c.archived || !c.en_campo) return null;
  const cerradas = etapasCerradasDe(c) ?? [];
  if (!cerradas.includes("seguimiento")) return "seguimiento";
  return cerradas.includes("cierre") ? null : "cierre";
}

/** "498 de 800 entrevistas", "420 de 1,543 casos con llamada", "12 respuestas" sin meta. */
export function cifraDelCampo(campo: CampoDeCampana): string {
  const nombre = campo.unidad === "llamadas" ? ["caso con llamada", "casos con llamada"]
    : campo.unidad === "respuestas" ? ["respuesta", "respuestas"] : ["entrevista", "entrevistas"];
  const n = campo.total || campo.actual;
  return `${formatoConteo(campo.actual)}${campo.total ? ` de ${formatoConteo(campo.total)}` : ""} ${nombre[n === 1 ? 0 : 1]}`;
}

/** "Corte del 10 dic", o vacío sin fecha. */
export function corteDelCampo(campo: CampoDeCampana): string {
  const dia = fechaCorta(campo.corte);
  return dia ? `Corte del ${dia}` : "";
}
