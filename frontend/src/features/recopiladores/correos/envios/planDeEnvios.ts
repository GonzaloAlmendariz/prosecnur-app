// El plan de envíos de una campaña de correo: la fecha de la invitación, cuántos recordatorios y cada cuántos días.
// Puro: recibe los envíos y devuelve los envíos con su fecha, sin tocar los que ya salieron.
//
// La invitación lleva la fecha que se elige, aunque caiga en fin de semana (la vista lo avisa). Cada recordatorio se
// cuenta desde el envío anterior y, si se pide, pasa al siguiente día que no sea fin de semana ni una fecha del
// calendario académico del estudio (los feriados nacionales no se conocen aquí). Tampoco se planifica en un día que ya pasó.

import type { MailPlatform, MailSend } from "../../../../api/materialMail";
import type { EventoDelCalendario } from "../../../../api/materialCorreoCronograma";
import { fechaLocal } from "../modeloCalendarioDeEnvios";
import { MAX_ENVIOS, agregarRecordatorio, conInvitacion, quitarEnvio } from "../modeloEnvios";

export const MAX_RECORDATORIOS = MAX_ENVIOS - 1;
export const DIAS_ENTRE_ENVIOS = [2, 3, 4, 5, 6, 7, 10, 14] as const;
/** Con dos o tres recordatorios, el primero a los tres o cuatro días, se obtiene casi toda la respuesta adicional. */
const RECORDATORIOS_INICIALES = 2;
const DIAS_INICIALES = 4;

export type PlanDeEnvios = {
  /** Fecha de la invitación (AAAA-MM-DD); vacía si no se eligió. */
  inicio: string;
  recordatorios: number;
  dias: number;
  sinFinDeSemana: boolean;
};

type Contexto = {
  /** Fecha en que salió cada envío que ya salió (`send_id` → AAAA-MM-DD): no se mueve ni se quita. */
  salidos: ReadonlyMap<string, string>;
  eventos: readonly EventoDelCalendario[];
  /** AAAA-MM-DD: un recordatorio por salir no se planifica antes de hoy. */
  hoy: string;
  asunto?: string | null;
  plataforma?: MailPlatform | null;
};

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function aDate(fecha: string): Date {
  const [a, m, d] = fecha.split("-").map(Number);
  return new Date(a, m - 1, d);
}

export function sumarDias(fecha: string, n: number): string {
  const d = aDate(fecha);
  d.setDate(d.getDate() + n);
  return fechaLocal(d);
}

export function diasEntre(desde: string, hasta: string): number {
  return Math.round((aDate(hasta).getTime() - aDate(desde).getTime()) / 86_400_000);
}

/** Por qué un día no conviene para enviar; vacío si se puede. */
export function motivoParaEvitar(fecha: string, eventos: readonly EventoDelCalendario[]): string {
  if (!FECHA.test(fecha)) return "";
  const evento = eventos.find((e) => FECHA.test(e.desde) && e.desde <= fecha && fecha <= (FECHA.test(e.hasta) ? e.hasta : e.desde));
  if (evento) return evento.nombre ? `Coincide con ${evento.nombre}` : "Coincide con una fecha del calendario académico";
  const dia = aDate(fecha).getDay();
  return dia === 6 ? "Cae en sábado" : dia === 0 ? "Cae en domingo" : "";
}

/** El primer día sin motivo para evitarlo desde `fecha`, ella incluida. Si en cuatro meses no hay ninguno, la fecha pedida. */
function diaLibreDesde(fecha: string, eventos: readonly EventoDelCalendario[]): string {
  for (let i = 0; i < 120; i += 1) {
    const f = sumarDias(fecha, i);
    if (!motivoParaEvitar(f, eventos)) return f;
  }
  return fecha;
}

/** El plan con que se abre el panel: el que ya tiene la campaña o, sin recordatorios, dos cada cuatro días. */
export function planInicial(envios: readonly MailSend[], salidos: ReadonlyMap<string, string>): PlanDeEnvios {
  const lista = conInvitacion(envios);
  const fechaDe = (e: MailSend) => salidos.get(e.send_id) || e.date || "";
  const recordatorios = lista.length - 1;
  const saltos: number[] = [];
  for (let i = 1; i < lista.length; i += 1) {
    const [a, b] = [fechaDe(lista[i - 1]), fechaDe(lista[i])];
    if (FECHA.test(a) && FECHA.test(b) && b > a) saltos.push(diasEntre(a, b));
  }
  saltos.sort((a, b) => a - b);
  const medio = saltos.length ? saltos[Math.floor((saltos.length - 1) / 2)] : DIAS_INICIALES;
  return {
    inicio: fechaDe(lista[0]),
    recordatorios: recordatorios || RECORDATORIOS_INICIALES,
    dias: DIAS_ENTRE_ENVIOS.reduce<number>((mejor, d) => (Math.abs(d - medio) < Math.abs(mejor - medio) ? d : mejor), DIAS_ENTRE_ENVIOS[0]),
    sinFinDeSemana: true,
  };
}

/** Los envíos con el plan aplicado. Sin fecha de invitación no hay plan y vuelven como estaban. */
export function aplicarPlan(envios: readonly MailSend[], plan: PlanDeEnvios, contexto: Contexto): MailSend[] {
  let lista = conInvitacion(envios);
  if (!FECHA.test(plan.inicio)) return lista;
  const meta = Math.max(0, Math.min(MAX_RECORDATORIOS, plan.recordatorios));
  while (lista.length - 1 < meta) {
    const out = agregarRecordatorio(lista, contexto.asunto ?? null, contexto.plataforma ?? null);
    if (!out.sendId) break;
    lista = out.envios;
  }
  // Se quita desde el último; uno que ya salió se queda.
  for (let i = lista.length - 1; i > 0 && lista.length - 1 > meta; i -= 1) {
    if (!contexto.salidos.has(lista[i].send_id)) lista = quitarEnvio(lista, lista[i].send_id);
  }
  let previa = "";
  return lista.map((e, i) => {
    const salio = contexto.salidos.get(e.send_id);
    if (salio !== undefined) {
      previa = salio || e.date || previa || plan.inicio;
      return e;
    }
    const contada = i === 0 ? plan.inicio : sumarDias(previa || plan.inicio, plan.dias);
    const pedida = i > 0 && contada < contexto.hoy ? contexto.hoy : contada;
    const fecha = i > 0 && plan.sinFinDeSemana ? diaLibreDesde(pedida, contexto.eventos) : pedida;
    previa = fecha;
    return e.date === fecha ? e : { ...e, date: fecha };
  });
}

export type CambioDelPlan = { sendId: string; label: string; antes: string; despues: string; tipo: "salio" | "igual" | "cambia" | "nuevo" | "se_quita" };

/** Qué cambia en cada envío: lo que se ve antes de aplicar. */
export function cambiosDelPlan(antes: readonly MailSend[], despues: readonly MailSend[], salidos: ReadonlyMap<string, string>): CambioDelPlan[] {
  const previos = new Map(antes.map((e) => [e.send_id, e]));
  const quedan = new Set(despues.map((e) => e.send_id));
  const filas: CambioDelPlan[] = despues.map((e) => {
    const previo = previos.get(e.send_id);
    const base = { sendId: e.send_id, label: e.label, antes: previo?.date ?? "", despues: salidos.get(e.send_id) || e.date || "" };
    if (salidos.has(e.send_id)) return { ...base, tipo: "salio" };
    if (!previo) return { ...base, tipo: "nuevo" };
    return { ...base, tipo: base.antes === base.despues ? "igual" : "cambia" };
  });
  for (const e of antes) if (!quedan.has(e.send_id)) filas.push({ sendId: e.send_id, label: e.label, antes: e.date ?? "", despues: "", tipo: "se_quita" });
  return filas;
}
