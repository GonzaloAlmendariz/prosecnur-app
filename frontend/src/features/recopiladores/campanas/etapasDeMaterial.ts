// etapasDeMaterial.ts: qué etapas de una campaña están cerradas (ADR 0161 §3). Las secciones cerradas antes del
// ADR 0161 se guardaron con los nombres de antes; aquí se dice qué secciones de antes componen cada etapa de cada
// tipo, para leerlas sin migrar el registro. Una etapa cuenta como cerrada si todas las de antes que la componían
// lo estaban.

import type { CampanaMaterial, TipoDeCampana } from "../../../api/materialCampanas";
import { esEtapa, etapasCerradas, type Etapa } from "./etapas";

type Composicion = Readonly<Partial<Record<Etapa, readonly string[]>>>;

const COMPOSICION: Readonly<Partial<Record<TipoDeCampana, Composicion>>> = {
  aulas: { preparacion: ["origen", "accesos", "material"], salida: ["revision", "entrega"], cierre: ["entrega"] },
  territorial: { preparacion: ["origen", "material"], salida: ["entrega"], cierre: ["entrega"] },
  telefonica: { preparacion: ["origen", "material"], salida: ["entrega"], seguimiento: ["supervision"], cierre: ["entrega"] },
  correo: { preparacion: ["origen", "material"], salida: ["entrega"], cierre: ["entrega"] },
};

/** Las etapas cerradas de la campaña, o `null` si el registro no publica secciones cerradas. */
export function etapasCerradasDe(campana: Pick<CampanaMaterial, "tipo" | "secciones_cerradas">): string[] | null {
  if (!campana.secciones_cerradas) return null;
  const composicion = COMPOSICION[campana.tipo];
  // Un tipo que no pasó a las cinco etapas (supervisión: Columnas y Entrega) conserva sus secciones tal cual.
  if (!composicion) return [...campana.secciones_cerradas];
  return etapasCerradas(campana.secciones_cerradas, composicion);
}

/**
 * Las claves guardadas que hay que quitar para reabrir una etapa: la suya y las de antes que la cerraban. Una
 * clave de antes que también compone otra etapa (Entrega cerraba Salida a campo y Cierre) se quita igual: la
 * otra etapa conserva su propia clave si se cerró después del ADR 0161.
 */
export function clavesQueCierran(campana: Pick<CampanaMaterial, "tipo" | "secciones_cerradas">, etapa: string): string[] {
  const guardadas = campana.secciones_cerradas ?? [];
  const viejas = esEtapa(etapa) ? COMPOSICION[campana.tipo]?.[etapa] ?? [] : [];
  return guardadas.filter((c) => c === etapa || viejas.includes(c));
}
