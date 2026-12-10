/**
 * Seguimiento de una campaña de correo: el embudo de cada envío (recibieron, abrieron, hicieron clic, respondieron).
 * Puro y con test.
 *
 * Las cifras vienen hechas de Monitoreo › Correo por el plan del estudio (collection_campaigns_efectividad.R), la
 * misma lectura que "Rendimiento por envío". Aquí solo se toman los envíos de esta campaña, en el orden del plan, y
 * cada paso se lee sobre los que recibieron ese envío.
 */

import type { EnvioDelPlan, FuenteDeEfectividad, PlanDelEstudio } from "../../../api/materialPlanDelEstudio";

export type PasoDelEmbudo = {
  clave: "recibieron" | "abrieron" | "clic" | "respondieron";
  rotulo: string;
  personas: number | null;
  /** Sobre los que recibieron, 0 a 1; null sin dato o sin recibidos. */
  tasa: number | null;
};

export type EmbudoDelEnvio = {
  sendId: string;
  rotulo: string;
  kind: EnvioDelPlan["kind"];
  /** AAAA-MM-DD en que salió o, si no salió, la prevista. */
  dia: string;
  salio: boolean;
  /** Sin cifras leídas aunque haya salido (Monitoreo aún no lo leyó). */
  sinCifras: boolean;
  pasos: PasoDelEmbudo[];
  /** Respondieron sobre la base alcanzable del público (0 a 1). */
  aporte: number | null;
};

export type EmbudoDeLaCampana = {
  publico: string;
  fuente: FuenteDeEfectividad;
  envios: EmbudoDelEnvio[];
  /** Hay al menos un envío con cifras. */
  conCifras: boolean;
};

const ROTULOS: Record<PasoDelEmbudo["clave"], string> = {
  recibieron: "Recibieron",
  abrieron: "Abrieron",
  clic: "Hicieron clic",
  respondieron: "Respondieron",
};

const diaDe = (iso: string) => (/^\d{4}-\d{2}-\d{2}/.test(iso) ? iso.slice(0, 10) : "");

export function embudoDeLaCampana(plan: PlanDelEstudio, campanaId: string): EmbudoDeLaCampana | null {
  for (const p of plan.publicos) {
    const propios = p.envios.filter((e) => e.campanaId === campanaId);
    if (!propios.length) continue;
    const envios = [...propios].sort((a, b) => a.posicion - b.posicion).map((e): EmbudoDelEnvio => {
      const c = e.efectividad;
      const recibieron = c?.recibieron ?? null;
      const pasos = (Object.keys(ROTULOS) as PasoDelEmbudo["clave"][]).map((clave): PasoDelEmbudo => {
        const personas = c ? c[clave] : null;
        const tasa = clave === "recibieron"
          ? (personas != null && personas > 0 ? 1 : null)
          : personas != null && recibieron != null && recibieron > 0 ? personas / recibieron : null;
        return { clave, rotulo: ROTULOS[clave], personas, tasa };
      });
      const salio = e.estado === "enviado";
      return {
        sendId: e.sendId,
        rotulo: e.label,
        kind: e.kind,
        dia: diaDe(e.enviadoAt) || e.fecha,
        salio,
        sinCifras: salio && !c,
        pasos,
        aporte: c?.aporte ?? null,
      };
    });
    return { publico: p.publico, fuente: plan.efectividadFuente, envios, conCifras: envios.some((e) => e.pasos[0].personas != null) };
  }
  return null;
}
