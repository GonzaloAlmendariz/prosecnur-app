// modeloEnviosPorRonda.ts — los envíos del plan del estudio agrupados por ronda, sin React.
//
// Una ronda junta el mismo envío de todos los públicos: la invitación de cada público, el recordatorio 1 de cada
// público, y así. Cada sobre es un envío de un público. Los envíos que Mailchimp hizo fuera del plan van en su
// propia ronda, "Fuera del plan", uno por día y público.
//
// El tono y el día de cada sobre son los mismos de la línea de tiempo del Plan del estudio (filaDelPublico): un solo
// lugar decide si un envío salió, está listo, previsto o con la fecha pasada.

import type { EnvioDelPlan, PlanDelEstudio } from "../../../api/materialPlanDelEstudio";
import { MAIL_SEND_AUDIENCES, type MailSendAudience } from "../../../api/materialMail";
import { ROTULO_DE_AUDIENCIA } from "../correos/modeloEnvios";
import { leerFecha } from "../../../lib/formatoFecha";
import { filaDelPublico, type TonoDeHito } from "./modeloPlanDelEstudio";

export type SobreDeEnvio = {
  clave: string;
  publico: string;
  campanaId: string;
  campana: string;
  /** `null` en un envío hecho fuera del plan. */
  sendId: string | null;
  /** 0 la invitación, k el recordatorio k; fuera del plan, el número de la ronda en Mailchimp. */
  ronda: number;
  /** "Invitación", "Recordatorio 2" o, fuera del plan, "Ronda 3 en Mailchimp". */
  nombre: string;
  tono: TonoDeHito;
  /** AAAA-MM-DD: el del envío real si salió; si no, el previsto. "" sin fecha. */
  dia: string;
  /** Hora del envío real (HH:MM) si Mailchimp lo envió; "" si no. */
  hora: string;
  enviados: number | null;
  /** Campañas de Mailchimp que lo enviaron (grupos A y B de una prueba de horarios: 2). */
  grupos: number;
  /** A quién va, como en Entrega: "Todos", "Sin respuesta"; "" fuera del plan o si el envío no lo dice. */
  destinatarios: string;
  /** Fuera del plan: los títulos de las campañas de Mailchimp de ese día. */
  titulos: string[];
};

export type RondaDeEnvios = {
  clave: string;
  /** "Invitación", "Recordatorio 1", "Fuera del plan". */
  rotulo: string;
  sobres: SobreDeEnvio[];
  /** Primer y último día con fecha de la ronda; "" si ninguno tiene. */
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

/** Los envíos del plan por ronda, en orden: invitación, recordatorios y, si hay, lo enviado fuera del plan. */
export function rondasDelPlan(plan: PlanDelEstudio, hoy: string = plan.hoy): RondaDeEnvios[] {
  const porRonda = new Map<number, SobreDeEnvio[]>();
  const fuera: SobreDeEnvio[] = [];
  for (const p of plan.publicos) {
    const fila = filaDelPublico(p, hoy);
    const hito = new Map(fila.hitos.map((h) => [h.clave, h]));
    for (const e of p.envios) {
      const clave = `${e.campanaId}/${e.sendId}`;
      const h = hito.get(clave);
      const tono: TonoDeHito = h?.tono ?? (e.estado === "enviado" ? "enviado" : e.estado === "previsto" ? "previsto" : "listo");
      const n = rondaDe(e);
      const lista = porRonda.get(n) ?? [];
      lista.push({
        clave: `${p.publico}/${clave}`,
        publico: p.publico,
        campanaId: e.campanaId,
        campana: e.campana,
        sendId: e.sendId,
        ronda: n,
        nombre: e.label || rotuloDeRonda(n),
        tono,
        dia: h?.dia ?? e.fecha,
        hora: tono === "enviado" ? horaDe(e.enviadoAt) : "",
        enviados: tono === "enviado" ? e.enviados : null,
        grupos: e.grupos,
        destinatarios: e.kind === "invitacion" ? ROTULO_DE_AUDIENCIA.todos : destinatariosDe(e.audiencia),
        titulos: [],
      });
      porRonda.set(n, lista);
    }
    p.fueraDelPlan.forEach((r, i) => {
      fuera.push({
        clave: `${p.publico}/mc/${r.dia}`,
        publico: p.publico,
        campanaId: r.campanaId,
        campana: "",
        sendId: null,
        ronda: i + 1,
        nombre: `Ronda ${i + 1} en Mailchimp`,
        tono: "fuera",
        dia: r.dia,
        hora: "",
        enviados: r.enviados,
        grupos: r.campanas,
        destinatarios: "",
        titulos: r.titulos,
      });
    });
  }
  const ordenar = (xs: SobreDeEnvio[]) =>
    [...xs].sort((a, b) => (a.dia || "9999").localeCompare(b.dia || "9999") || a.hora.localeCompare(b.hora) || a.publico.localeCompare(b.publico, "es"));
  const rango = (xs: SobreDeEnvio[]) => {
    const dias = xs.map((x) => x.dia).filter(Boolean).sort();
    return { desde: dias[0] ?? "", hasta: dias[dias.length - 1] ?? "" };
  };
  const rondas: RondaDeEnvios[] = [...porRonda.keys()]
    .sort((a, b) => a - b)
    .map((n) => {
      const sobres = ordenar(porRonda.get(n)!);
      return { clave: n === 0 ? "invitacion" : `recordatorio-${n}`, rotulo: rotuloDeRonda(n), sobres, ...rango(sobres) };
    });
  if (fuera.length) {
    const sobres = ordenar(fuera);
    rondas.push({ clave: "fuera", rotulo: "Fuera del plan", sobres, ...rango(sobres) });
  }
  return rondas;
}

/**
 * La ronda que se abre primero: la que tiene lo próximo por salir (listo o previsto desde hoy); si todo salió,
 * la última con algo enviado; si no, la primera.
 */
export function rondaInicial(rondas: readonly RondaDeEnvios[], hoy: string): string {
  const pendiente = rondas
    .flatMap((r) => r.sobres.filter((s) => (s.tono === "listo" || s.tono === "previsto") && s.dia && s.dia >= hoy).map((s) => ({ r, s })))
    .sort((a, b) => a.s.dia.localeCompare(b.s.dia))[0];
  if (pendiente) return pendiente.r.clave;
  const conEnvio = [...rondas].reverse().find((r) => r.sobres.some((s) => s.tono === "enviado" || s.tono === "fuera"));
  return (conEnvio ?? rondas[0])?.clave ?? "";
}

/** El sobre que se abre al entrar a una ronda: el más urgente (fecha pasada, listo, previsto), si no el primero. */
export function sobreInicial(ronda: RondaDeEnvios): SobreDeEnvio | null {
  const urgencia = (s: SobreDeEnvio) => (s.tono === "pasado" ? 0 : s.tono === "listo" ? 1 : s.tono === "previsto" ? 2 : 3);
  return [...ronda.sobres].sort((a, b) => urgencia(a) - urgencia(b))[0] ?? null;
}

/** Cuántos sobres de la ronda hay por tono, en el orden enviado, listo, pasado, previsto. */
export function conteoPorTono(ronda: RondaDeEnvios): { tono: TonoDeHito; n: number }[] {
  const n = new Map<TonoDeHito, number>();
  for (const s of ronda.sobres) n.set(s.tono, (n.get(s.tono) ?? 0) + 1);
  return [...n.entries()].map(([tono, k]) => ({ tono, n: k })).sort((a, b) => ORDEN_DEL_TONO[a.tono] - ORDEN_DEL_TONO[b.tono]);
}
