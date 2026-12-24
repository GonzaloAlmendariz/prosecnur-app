// modeloEnviosPorCampana.ts: los envíos del plan del estudio como una pila por campaña, sin React.
//
// Cada campaña de correo (un público) es una pila: adelante la invitación y detrás sus recordatorios en el orden del
// plan. Las rondas que Mailchimp envió después del último envío del plan quedan al final de la misma pila, numeradas
// con su número de ronda en Mailchimp, como en la línea de tiempo (tras un plan de 6 envíos, "Ronda 7 en
// Mailchimp"). Las que el backend no emparejó y no son posteriores van igual, con un aviso propio. El emparejamiento de rondas de Mailchimp con
// los envíos del plan lo hace el backend (campaigns/conjunto); aquí solo se ordena.
//
// El tono y el día de cada sobre son los mismos de la línea de tiempo del Plan del estudio (filaDelPublico): un solo
// lugar decide si un envío salió, está listo, previsto o con la fecha pasada.

import type { EnvioDelPlan, PlanDelEstudio } from "../../../api/materialPlanDelEstudio";
import { MAIL_SEND_AUDIENCES, type MailSendAudience } from "../../../api/materialMail";
import { ROTULO_DE_AUDIENCIA } from "../correos/modeloEnvios";
import { leerFecha } from "../../../lib/formatoFecha";
import { formatoConteo } from "../../../lib/formatoNumero";
import { filaDelPublico, nombreDelEnvio, type TonoDeHito } from "./modeloPlanDelEstudio";

export type SobreDeEnvio = {
  clave: string;
  publico: string;
  campanaId: string;
  campana: string;
  /** `null` en un envío hecho fuera del plan. */
  sendId: string | null;
  /** 0 la invitación, k el recordatorio k; una ronda fuera del plan, su número de ronda en Mailchimp (1 es la invitación). */
  ronda: number;
  /** Ronda fuera del plan con fecha posterior al último envío del plan; si no, una sin emparejar con el plan. */
  posterior: boolean;
  /** "Invitación", "Recordatorio 2" o el rótulo del plan ("Último recordatorio"). */
  nombre: string;
  tono: TonoDeHito;
  /** AAAA-MM-DD: el del envío real si salió; si no, el previsto. "" sin fecha. */
  dia: string;
  /** Hora del envío real (HH:MM) si Mailchimp lo envió; "" si no. */
  hora: string;
  enviados: number | null;
  /** Enviados menos rebotes; `null` si todavía no hay lectura de rebotes. */
  entregados: number | null;
  /** Campañas de Mailchimp que lo enviaron (grupos A y B de una prueba de horarios: 2). */
  grupos: number;
  /** A quién va, como en Entrega: "Todos", "Sin respuesta"; "" fuera del plan o si el envío no lo dice. */
  destinatarios: string;
  /** Fuera del plan: los títulos de las campañas de Mailchimp de ese día. */
  titulos: string[];
};

export type PilaDeCampana = {
  /** El público: una campaña de correo por público. */
  clave: string;
  rotulo: string;
  campanaId: string;
  /** Invitación, recordatorios del plan y, al final, las rondas fuera del plan. */
  sobres: SobreDeEnvio[];
  /** Cuántos sobres son del plan: los siguientes son rondas fuera del plan. */
  delPlan: number;
  /** Primer y último día con fecha de la pila; "" si ninguno tiene. */
  desde: string;
  hasta: string;
};

export const ROTULO_DEL_TONO: Record<TonoDeHito, string> = {
  enviado: "Enviado",
  listo: "Listo",
  previsto: "Previsto",
  pasado: "Fecha pasada",
  sin_conciliar: "Sin conciliar",
  fuera: "Fuera del plan",
};

/** El rótulo para dos o más: "3 enviados, 2 con fecha pasada". */
export const PLURAL_DEL_TONO: Record<TonoDeHito, string> = {
  enviado: "Enviados",
  listo: "Listos",
  previsto: "Previstos",
  pasado: "Con fecha pasada",
  sin_conciliar: "Sin conciliar",
  fuera: "Fuera del plan",
};

const ORDEN_DEL_TONO: Record<TonoDeHito, number> = { enviado: 0, fuera: 0, listo: 1, pasado: 2, sin_conciliar: 2, previsto: 3 };

/** La hora local (HH:MM) del envío real, con la misma conversión que su día (diaDe usa leerFecha). */
const horaDe = (iso: string) => {
  if (!/T\d{2}:\d{2}/.test(iso)) return "";
  const f = leerFecha(iso);
  return f ? `${String(f.getHours()).padStart(2, "0")}:${String(f.getMinutes()).padStart(2, "0")}` : "";
};

const destinatariosDe = (a: string) =>
  (MAIL_SEND_AUDIENCES as readonly string[]).includes(a) ? ROTULO_DE_AUDIENCIA[a as MailSendAudience] : "";

/** La ronda de un envío del plan: la invitación es la 0; el recordatorio k, la k (`posicion` empieza en 1). */
function rondaDe(e: EnvioDelPlan): number {
  return e.kind === "invitacion" ? 0 : Math.max(1, e.posicion - 1);
}

const rotuloDeRonda = (n: number) => (n === 0 ? "Invitación" : `Recordatorio ${n}`);

/** Las campañas del plan, cada una con su pila de envíos en orden, y las rondas fuera del plan al final. */
export function campanasDelPlan(plan: PlanDelEstudio, hoy: string = plan.hoy): PilaDeCampana[] {
  const pilas: PilaDeCampana[] = [];
  for (const p of plan.publicos) {
    const fila = filaDelPublico(p, hoy);
    const hito = new Map(fila.hitos.map((h) => [h.clave, h]));
    const delPlan: SobreDeEnvio[] = [...p.envios]
      .map((e) => {
        const clave = `${e.campanaId}/${e.sendId}`;
        const h = hito.get(clave);
        const tono: TonoDeHito = h?.tono ?? (e.estado === "enviado" ? "enviado" : e.estado === "previsto" ? "previsto" : "listo");
        const n = rondaDe(e);
        return {
          posterior: false,
          clave: `${p.publico}/${clave}`,
          publico: p.publico,
          campanaId: e.campanaId,
          campana: e.campana,
          sendId: e.sendId,
          ronda: n,
          nombre: nombreDelEnvio({ ...e, label: e.label || rotuloDeRonda(n) }),
          tono,
          dia: h?.dia ?? e.fecha,
          hora: tono === "enviado" ? horaDe(e.enviadoAt) : "",
          enviados: tono === "enviado" ? e.enviados : null,
          entregados: tono === "enviado" ? e.efectividad?.recibieron ?? null : null,
          grupos: e.grupos,
          destinatarios: e.kind === "invitacion" ? ROTULO_DE_AUDIENCIA.todos : destinatariosDe(e.audiencia),
          titulos: [],
        };
      })
      // Por fecha, como en la línea de tiempo: con dos rondas, la invitación de la segunda va después de los
      // recordatorios de la primera. Lo que no tiene fecha queda al final, en el orden del plan.
      .sort((a, b) => (a.dia || "9999").localeCompare(b.dia || "9999") || a.ronda - b.ronda);
    // Solo una ronda con fecha posterior al último envío del plan es un recordatorio extra. Una anterior es un
    // envío sin registro que el backend todavía no emparejó con el plan: conserva su número de ronda en Mailchimp.
    const ultima = delPlan.reduce((m, s) => Math.max(m, s.ronda), -1);
    const ultimoDia = delPlan.map((s) => s.dia).filter(Boolean).sort().pop() ?? "";
    let extra = 0;
    const fuera: SobreDeEnvio[] = [...p.fueraDelPlan]
      .sort((a, b) => a.dia.localeCompare(b.dia))
      .map((r, i) => {
        const posterior = !delPlan.length || (!!ultimoDia && r.dia > ultimoDia && delPlan.every((s) => !!s.dia));
        // El número de ronda en Mailchimp, como en la línea de tiempo: la invitación es la ronda 1, así que una ronda
        // posterior al plan va tras las que ocupa el plan.
        const n = posterior ? ultima + 2 + extra++ : i + 1;
        return {
          clave: `${p.publico}/mc/${r.dia}`,
          publico: p.publico,
          campanaId: r.campanaId,
          campana: delPlan[0]?.campana ?? "",
          sendId: null,
          ronda: n,
          posterior,
          nombre: `Ronda ${n} en Mailchimp`,
          tono: "fuera",
          dia: r.dia,
          hora: "",
          enviados: r.enviados,
          entregados: r.efectividad?.recibieron ?? null,
          grupos: r.campanas,
          destinatarios: "",
          titulos: r.titulos,
        };
      });
    const sobres = [...delPlan, ...fuera];
    if (!sobres.length) continue;
    const dias = sobres.map((x) => x.dia).filter(Boolean).sort();
    pilas.push({
      clave: p.publico,
      rotulo: p.publico,
      campanaId: delPlan[0]?.campanaId ?? fuera[0]?.campanaId ?? "",
      sobres,
      delPlan: delPlan.length,
      desde: dias[0] ?? "",
      hasta: dias[dias.length - 1] ?? "",
    });
  }
  return pilas;
}

const pendiente = (s: SobreDeEnvio) => s.tono === "pasado" || s.tono === "listo" || s.tono === "previsto";

/** El sobre que se abre al entrar a una campaña: el próximo por salir (fecha pasada, listo o previsto); si todo salió, la invitación. */
export function sobreInicial(pila: PilaDeCampana): SobreDeEnvio | null {
  return pila.sobres.find(pendiente) ?? pila.sobres[0] ?? null;
}

/** La campaña que se abre primero: la que tiene lo más urgente (fecha pasada, luego lo próximo por fecha). */
export function campanaInicial(pilas: readonly PilaDeCampana[], hoy: string): string {
  const urgente = pilas.find((p) => p.sobres.some((s) => s.tono === "pasado"));
  if (urgente) return urgente.clave;
  const proxima = pilas
    .flatMap((p) => p.sobres.filter((s) => (s.tono === "listo" || s.tono === "previsto") && s.dia && s.dia >= hoy).map((s) => ({ p, s })))
    .sort((a, b) => a.s.dia.localeCompare(b.s.dia))[0];
  return (proxima?.p ?? pilas[0])?.clave ?? "";
}

/** "1,767 de 1,800 entregados" o, sin lectura de rebotes, "1,800 enviados". "" si no salió. */
export function alcanceDelSobre(s: Pick<SobreDeEnvio, "enviados" | "entregados">): string {
  if (s.enviados === null) return "";
  if (s.entregados !== null) return `${formatoConteo(s.entregados)} de ${formatoConteo(s.enviados)} ${s.enviados === 1 ? "entregado" : "entregados"}`;
  return `${formatoConteo(s.enviados)} ${s.enviados === 1 ? "enviado" : "enviados"}`;
}

/** Cuántos sobres de la pila hay por tono, en el orden enviado, listo, pasado, previsto. */
export function conteoPorTono(pila: Pick<PilaDeCampana, "sobres">): { tono: TonoDeHito; n: number }[] {
  const n = new Map<TonoDeHito, number>();
  for (const s of pila.sobres) n.set(s.tono, (n.get(s.tono) ?? 0) + 1);
  return [...n.entries()].map(([tono, k]) => ({ tono, n: k })).sort((a, b) => ORDEN_DEL_TONO[a.tono] - ORDEN_DEL_TONO[b.tono]);
}

/**
 * Lo que va en el sello y el lacre, como en la leyenda del plan: "I" la invitación, "R2" el recordatorio 2 y "7" la
 * ronda 7 en Mailchimp, fuera del plan.
 */
export function marcaDelSobre(s: Pick<SobreDeEnvio, "ronda" | "tono">): string {
  if (s.tono === "fuera") return String(s.ronda);
  return s.ronda === 0 ? "I" : `R${s.ronda}`;
}
