// Conciliar a mano las campañas de Mailchimp de un público con su plan (collection_campaigns_conciliar.R).
//
// Es la red de seguridad para estudios cuyos envíos se armaron directamente en Mailchimp: lo normal es que la app
// cree los borradores y los registre. Cada campaña de Mailchimp se asigna a un envío del plan, a un grupo de él
// (A o B, por ejemplo mañana y tarde) o queda fuera del plan. Se cruza por el id de la campaña, nunca por el nombre.

import type { Conciliacion, EnvioDeMailchimp, PublicoDelPlan } from "../../../api/materialPlanDelEstudio";

export const GRUPOS = ["A", "B"] as const;
export const FUERA = "fuera";

export type OpcionDeConciliacion = { value: string; label: string };

const sinPrefijo = (campanaId: string) => campanaId.replace(/^correo\./, "");

/** Las opciones del selector: cada envío del plan, cada envío partido en grupos y "Fuera del plan". */
export function opcionesDelPublico(p: PublicoDelPlan): OpcionDeConciliacion[] {
  const variasCampanas = new Set(p.envios.map((e) => e.campanaId)).size > 1;
  const out: OpcionDeConciliacion[] = [];
  for (const e of p.envios) {
    const nombre = variasCampanas ? `${e.label} de ${e.campana}` : e.label;
    out.push({ value: `envio|${e.campanaId}|${e.sendId}`, label: nombre });
    for (const g of GRUPOS) out.push({ value: `grupo|${e.campanaId}|${e.sendId}|${g}`, label: `${nombre}, grupo ${g}` });
  }
  out.push({ value: FUERA, label: "Fuera del plan" });
  return out;
}

/** Lo que el selector muestra hoy para una campaña de Mailchimp. */
export function valorDe(m: EnvioDeMailchimp): string {
  if (m.uso === "fuera" || !m.sendId) return FUERA;
  if (m.uso === "grupo" && m.grupo) return `grupo|${m.campanaId}|${m.sendId}|${m.grupo}`;
  return `envio|${m.campanaId}|${m.sendId}`;
}

/** La decisión que se guarda para una campaña de Mailchimp con el valor elegido. */
export function aConciliacion(m: EnvioDeMailchimp, valor: string, p: PublicoDelPlan): Conciliacion {
  if (valor === FUERA) {
    const campana = m.campanaId || p.envios[0]?.campanaId || "";
    return { mcId: m.mcId, uso: "fuera", campaignId: sinPrefijo(campana) };
  }
  const [uso, campanaId, sendId, grupo] = valor.split("|");
  return uso === "grupo"
    ? { mcId: m.mcId, uso: "grupo", campaignId: sinPrefijo(campanaId), sendId, grupo }
    : { mcId: m.mcId, uso: "envio", campaignId: sinPrefijo(campanaId), sendId };
}

/** Hay algo que conciliar: alguna campaña de Mailchimp del público está emparejada por fecha o sin asignar. */
export const hayPorConciliar = (p: PublicoDelPlan) => (p.mailchimp ?? []).some((m) => m.por !== "registro");
