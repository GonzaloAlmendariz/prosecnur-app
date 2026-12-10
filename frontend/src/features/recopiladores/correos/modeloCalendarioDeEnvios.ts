// Material de campo > Correo > Entrega > Calendario de envíos (ADR 0155 §5, ítem 12 del checklist de construcción).
//
// El calendario de UNA campaña: su invitación y sus recordatorios en semanas de lunes a domingo, y, si se pide, los
// envíos de las otras campañas del estudio (comparten la audiencia del estudio). Sale del mismo modelo que el
// Cronograma del estudio (`GET /api/recopiladores/correo/cronograma`): no hay una segunda fuente de fechas.
//
// Color de cada envío propio en la grilla, con lo que la app sabe de verdad:
//   - "exportado" (Salió): ya está en la plataforma (borrador, programado, enviado o paquete exportado);
//   - "vencido": la fecha prevista ya pasó y el envío no salió;
//   - "planificado": la fecha prevista es hoy o después y todavía no salió.
// El rótulo del estado (Enviado, Medido, Borrador en Mailchimp...) es el común de `estadoDelEnvio.ts` (R3).

import type { CronogramaDeEnvios } from "../../../api/materialCorreoCronograma";
import type { LecturaDelEnvio } from "./estadoDelEnvio";
import { fechaDia } from "../../../lib/formatoFecha";

export type EstadoDelEnvio = "exportado" | "vencido" | "planificado";

export type EnvioDelCalendario = {
  sendId: string;
  label: string;
  fecha: string;
  destinatarios: string;
  /** De esta campaña (con estado) o de otra del estudio (solo referencia). */
  propio: boolean;
  campana: string;
  estado: EstadoDelEnvio | null;
  exportadoEn: string | null;
  /** El estado del envío en el vocabulario común (`estadoDelEnvio.ts`), cuando se pudo leer la campaña. */
  lectura?: LecturaDelEnvio | null;
};

export type DiaDelCalendario = {
  fecha: string;
  dia: number;
  mes: number;
  esHoy: boolean;
  pasado: boolean;
  finDeSemana: boolean;
  /** Fechas del calendario académico del estudio que cubren el día (feriado, exámenes), por nombre. */
  eventos: string[];
  envios: EnvioDelCalendario[];
};

export type CalendarioDeLaCampana = {
  /** Semanas de lunes a domingo; vacío si ningún envío de la vista tiene fecha. */
  semanas: DiaDelCalendario[][];
  propios: EnvioDelCalendario[];
  sinFecha: { sendId: string; label: string; destinatarios: string }[];
  /** La campaña no figura en el cronograma (recién creada o borrada en otra pestaña). */
  campanaAusente: boolean;
  otrasCampanas: number;
};

export const ROTULO_DE_ESTADO: Readonly<Record<EstadoDelEnvio, string>> = {
  exportado: "Salió",
  vencido: "Fecha pasada sin salir",
  planificado: "Por salir",
};

export const DIAS_DE_LA_SEMANA = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"] as const;

/** AAAA-MM-DD de una fecha local, sin pasar por UTC. */
export function fechaLocal(d: Date): string {
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${dd}`;
}

function aDate(fecha: string): Date {
  const [a, m, d] = fecha.split("-").map(Number);
  return new Date(a, m - 1, d);
}

function sumarDias(fecha: string, n: number): string {
  const d = aDate(fecha);
  d.setDate(d.getDate() + n);
  return fechaLocal(d);
}

function lunesDe(fecha: string): string {
  const d = aDate(fecha);
  return sumarDias(fecha, -((d.getDay() + 6) % 7));
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** "jue 3 dic": el día de la semana y la fecha (`lib/formatoFecha`). */
export function fechaCorta(fecha: string): string {
  return fechaDia(aDate(fecha));
}

export function calendarioDeLaCampana(
  cronograma: CronogramaDeEnvios,
  campaignId: string,
  opciones: { exportados?: Readonly<Record<string, string>>; verOtras: boolean; hoy: string; lecturas?: ReadonlyMap<string, LecturaDelEnvio> },
): CalendarioDeLaCampana {
  const { exportados = {}, verOtras, hoy, lecturas } = opciones;
  const propia = cronograma.fases.find((f) => f.campaign_id === campaignId) ?? null;
  const otras = cronograma.fases.filter((f) => f.campaign_id !== campaignId);

  const propios: EnvioDelCalendario[] = [];
  const sinFecha: CalendarioDeLaCampana["sinFecha"] = [];
  for (const a of propia?.actividades ?? []) {
    if (!a.fecha || !FECHA.test(a.fecha)) {
      sinFecha.push({ sendId: a.send_id, label: a.label, destinatarios: a.destinatarios });
      continue;
    }
    const exportadoEn = exportados[a.send_id] ?? null;
    // Con la lectura de la campaña manda su estado: salió si se envió o quedó en la plataforma (borrador, programado
    // o paquete exportado). Sin ella, lo que dice el registro de exportaciones.
    const lectura = lecturas?.get(a.send_id) ?? null;
    const salio = lectura ? ["en_mailchimp", "exportado", "programado", "enviado", "medido"].includes(lectura.estado) : Boolean(exportadoEn);
    const estado: EstadoDelEnvio = salio ? "exportado" : a.fecha < hoy ? "vencido" : "planificado";
    propios.push({ sendId: a.send_id, label: a.label, fecha: a.fecha, destinatarios: a.destinatarios, propio: true, campana: propia?.nombre ?? "", estado, exportadoEn, lectura });
  }
  const ajenos: EnvioDelCalendario[] = verOtras
    ? otras.flatMap((f) => f.actividades
      .filter((a) => a.fecha && FECHA.test(a.fecha))
      .map((a) => ({ sendId: a.send_id, label: a.label, fecha: a.fecha as string, destinatarios: a.destinatarios, propio: false, campana: f.nombre, estado: null, exportadoEn: null })))
    : [];

  const todos = [...propios, ...ajenos];
  const semanas: DiaDelCalendario[][] = [];
  if (todos.length) {
    const fechas = todos.map((e) => e.fecha).sort();
    // El rango incluye hoy cuando cae a menos de cuatro semanas de los envíos: así se ve cuánto falta.
    const desdeEnvios = fechas[0];
    const hastaEnvios = fechas[fechas.length - 1];
    const cerca = hoy >= sumarDias(desdeEnvios, -28) && hoy <= sumarDias(hastaEnvios, 28);
    // Al menos cinco semanas, lo que ocupa un mes (auditoría M17): con dos semanas de envíos la grilla dejaba media
    // pantalla vacía. Se alarga hacia adelante, donde están los envíos que faltan.
    const desde = lunesDe(cerca && hoy < desdeEnvios ? hoy : desdeEnvios);
    const hasta = maxFecha(
      sumarDias(lunesDe(cerca && hoy > hastaEnvios ? hoy : hastaEnvios), 6),
      sumarDias(desde, 7 * SEMANAS_MINIMAS - 1),
    );
    const eventos = cronograma.calendario_academico.eventos.filter((e) => FECHA.test(e.desde));
    const porFecha = new Map<string, EnvioDelCalendario[]>();
    for (const e of todos) porFecha.set(e.fecha, [...(porFecha.get(e.fecha) ?? []), e]);
    let semana: DiaDelCalendario[] = [];
    for (let f = desde; f <= hasta; f = sumarDias(f, 1)) {
      const d = aDate(f);
      semana.push({
        fecha: f,
        dia: d.getDate(),
        mes: d.getMonth() + 1,
        esHoy: f === hoy,
        pasado: f < hoy,
        finDeSemana: d.getDay() === 0 || d.getDay() === 6,
        eventos: eventos.filter((e) => e.desde <= f && f <= (FECHA.test(e.hasta) ? e.hasta : e.desde)).map((e) => e.nombre || "Fecha del calendario académico"),
        // Los propios primero: son los que se preparan desde aquí.
        envios: (porFecha.get(f) ?? []).sort((a, b) => Number(b.propio) - Number(a.propio)),
      });
      if (semana.length === 7) { semanas.push(semana); semana = []; }
    }
  }
  return { semanas, propios, sinFecha, campanaAusente: !propia, otrasCampanas: otras.length };
}

/** El día que se abre al entrar: hoy si tiene un envío propio; si no, el próximo envío propio; si no, el último. */
const SEMANAS_MINIMAS = 5;

const maxFecha = (a: string, b: string) => (a > b ? a : b);

export function diaInicial(cal: CalendarioDeLaCampana, hoy: string): string | null {
  if (!cal.propios.length) return null;
  const fechas = cal.propios.map((e) => e.fecha).sort();
  return fechas.find((f) => f >= hoy) ?? fechas[fechas.length - 1];
}

/** Cuánto falta para una fecha (o cuánto pasó), en días de calendario: "hoy", "mañana", "en 5 días", "hace 2 días". */
export function cuantoFalta(fecha: string, hoy: string): string {
  if (!FECHA.test(fecha) || !FECHA.test(hoy)) return "";
  const dias = Math.round((aDate(fecha).getTime() - aDate(hoy).getTime()) / 86_400_000);
  if (dias === 0) return "hoy";
  if (dias === 1) return "mañana";
  if (dias === -1) return "ayer";
  return dias > 0 ? `en ${dias} días` : `hace ${-dias} días`;
}
