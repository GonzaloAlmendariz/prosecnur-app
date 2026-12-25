// El estado de un envío de la campaña de correo (la invitación o un recordatorio), con un solo vocabulario para la
// tabla de envíos de Preparación, el calendario y Envío por Mailchimp (propuesta R3 del diagnóstico del correo,
// 2026-12-10). Puro: sale del estado de la campaña que lee Envío por Mailchimp (`api/mailchimpRuta.ts`).
//
// Un envío avanza por un solo recorrido:
//   En preparación → Listo → En Mailchimp (o Exportado, en SurveyMonkey) → Programado → Enviado (medido)
// y aparte lleva avisos que no cambian su estado: la fecha ya pasó sin que saliera, el correo cambió después de
// aprobarlo, quién respondió no está al día para un recordatorio, o la fecha
// pasa del cierre del campo.
//
// Medido es un envío que salió y cuya lectura de quién respondió es posterior a su salida: la cifra de respuestas
// ya incluye lo que trajo. La app no envía ni programa (ADR 0110 §2): "Programado" y "Enviado" los lee de Mailchimp.

import type { EnvioDeLaRuta, EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { formatoConteo } from "../../../lib/formatoNumero";
import { fechaCorta } from "./modeloEnvios";

export type EstadoDeEnvio = "en_preparacion" | "listo" | "en_mailchimp" | "exportado" | "programado" | "enviado" | "medido";

export const ROTULO_DEL_ESTADO: Readonly<Record<EstadoDeEnvio, string>> = {
  en_preparacion: "En preparación",
  listo: "Listo para salir",
  en_mailchimp: "Borrador en Mailchimp",
  exportado: "Exportado",
  programado: "Programado",
  enviado: "Enviado",
  // Para quien mira la lista es un envío que salió, igual que en Envío por Mailchimp.
  medido: "Enviado",
};

export const TONO_DEL_ESTADO: Readonly<Record<EstadoDeEnvio, "neutral" | "info" | "success" | "warn">> = {
  en_preparacion: "neutral",
  listo: "info",
  en_mailchimp: "info",
  exportado: "info",
  programado: "info",
  enviado: "success",
  medido: "success",
};

/** Lo que falta para que el envío salga, en el orden en que se resuelve, con la etapa donde se hace. */
export type FaltaDelEnvio = { clave: "fecha" | "revision" | "enlaces" | "aprobacion" | "borrador"; texto: string; etapa: "preparacion" | "revision" | "salida" };

export type AvisoDelEnvio = { clave: "fecha_pasada" | "cambio_despues" | "lectura_vieja" | "sin_lectura" | "borrado" | "mailchimp" | "ingresos" | "tras_el_cierre"; texto: string };

export type LecturaDelEnvio = {
  estado: EstadoDeEnvio;
  rotulo: string;
  tono: (typeof TONO_DEL_ESTADO)[EstadoDeEnvio];
  falta: FaltaDelEnvio[];
  avisos: AvisoDelEnvio[];
  /** "1,188 personas", "1,188 personas según la lectura de hoy 9:40" o el motivo de que no haya cifra. */
  llegaA: string;
};

/** Horas tras las que quién respondió se da por viejo para un recordatorio que todavía no sale. */
export const HORAS_DE_LECTURA_AL_DIA = 24;

const ES_FECHA = /^\d{4}-\d{2}-\d{2}$/;

/** El envío ya salió: lo dice Mailchimp o la última lectura de Monitoreo, aunque no quede su borrador. */
export function yaSalio(s: Pick<EnvioDeLaRuta, "borrador" | "enviado_at">): boolean {
  const st = s.borrador?.mailchimp?.estado;
  return st === "sent" || st === "sending" || Boolean(s.enviado_at);
}

/** Cuándo salió (ISO): la hora de Mailchimp y, sin ella, la de Monitoreo; vacío si no ha salido o no se sabe. */
export function horaDeSalida(s: Pick<EnvioDeLaRuta, "borrador" | "enviado_at">): string {
  const mc = s.borrador?.mailchimp;
  const deMailchimp = mc?.estado === "sent" || mc?.estado === "sending" ? mc.send_time : "";
  return Number.isFinite(Date.parse(deMailchimp)) ? deMailchimp : s.enviado_at;
}

function salioEn(s: EnvioDeLaRuta): number | null {
  const t = Date.parse(horaDeSalida(s));
  return Number.isFinite(t) ? t : null;
}

/** El día en que saldrá: el programado en Mailchimp y, sin programar, el del plan. */
function diaDeSalida(s: EnvioDeLaRuta): string {
  const mc = s.borrador?.mailchimp;
  const t = mc?.estado === "schedule" ? Date.parse(mc.send_time) : NaN;
  return Number.isFinite(t) ? new Date(t).toLocaleDateString("en-CA", { timeZone: "America/Lima" }) : s.date;
}

/** Saldría después del último día del campo: quien lo reciba encuentra la encuesta cerrada. */
export function saleTrasElCierre(e: EstadoDeLaRuta, s: EnvioDeLaRuta): boolean {
  const dia = diaDeSalida(s);
  return !yaSalio(s) && ES_FECHA.test(e.cierre) && ES_FECHA.test(dia) && dia > e.cierre;
}

/** Las fechas del texto que pasan del cierre del campo, para verlas junto al correo que se prueba o se aprueba. */
export function fechasTrasElCierre(e: EstadoDeLaRuta | null, sendId: string | null): string[] {
  const s = e?.envios.find((x) => x.send_id === sendId) ?? e?.envios[0];
  return (s?.revision?.puntos ?? []).filter((p) => p.code === "field_dates").map((p) => p.detail);
}

/** Los envíos que Mailchimp mandará con el campo cerrado si nadie los cancela allá. Vacío si no hay ninguno. */
export function programadosTrasElCierre(e: EstadoDeLaRuta): string {
  const suyos = e.envios.filter((s) => s.borrador?.mailchimp?.estado === "schedule" && saleTrasElCierre(e, s)).map((s) => s.label);
  if (!suyos.length) return "";
  const uno = suyos.length === 1;
  return `El campo cierra el ${fechaCorta(e.cierre)} y ${uno ? "este envío sigue programado" : "estos envíos siguen programados"} en Mailchimp para después: ${suyos.join(", ")}. ${uno ? "Se cancela" : "Se cancelan"} en Mailchimp.`;
}

/** La lectura de quién respondió es anterior a la última salida de otro envío o tiene más de un día. */
export function lecturaVieja(e: EstadoDeLaRuta, s: EnvioDeLaRuta, ahora: Date): boolean {
  const leido = Date.parse(e.contactos.leido_en);
  if (!Number.isFinite(leido)) return true;
  const salidas = e.envios.filter((x) => x.send_id !== s.send_id).map(salioEn).filter((t): t is number => t != null);
  const ultima = salidas.length ? Math.max(...salidas) : null;
  return (ultima != null && leido < ultima) || ahora.getTime() - leido > HORAS_DE_LECTURA_AL_DIA * 3_600_000;
}

export function llegaATexto(s: EnvioDeLaRuta): string {
  const n = s.llega_a.personas;
  if (n != null) return `${formatoConteo(n)} ${n === 1 ? "persona" : "personas"}`;
  if (s.llega_a.segun === "sin_lectura") return "Sin dato";
  return "Sin lista";
}

/**
 * El estado de un envío. `exportadoEn` es la hora en que se exportó su paquete (SurveyMonkey o HTML),
 * del registro de la campaña; opcional.
 */
export function leerEnvio(
  e: EstadoDeLaRuta,
  s: EnvioDeLaRuta,
  opciones: { hoy: string; ahora: Date; exportadoEn?: string | null },
): LecturaDelEnvio {
  const mailchimp = e.plataforma !== "surveymonkey";
  const recordatorio = s.kind === "recordatorio";
  const st = s.borrador?.mailchimp?.estado ?? (s.borrador ? "desconocido" : null);
  const salio = yaSalio(s);

  const falta: FaltaDelEnvio[] = [];
  if (!salio) {
    if (!ES_FECHA.test(s.date)) falta.push({ clave: "fecha", texto: "Ponerle fecha", etapa: "preparacion" });
    const errores = s.revision?.errores ?? 0;
    if (s.revision && !s.revision.listo) {
      falta.push({ clave: "revision", texto: errores > 0 ? `Corregir ${errores} ${errores === 1 ? "punto" : "puntos"} del correo` : "Corregir el correo", etapa: "preparacion" });
    }
    if (e.contactos.efectivos === 0) falta.push({ clave: "enlaces", texto: "Importar la lista", etapa: "preparacion" });
    else if (e.contactos.con_enlace < e.contactos.efectivos) falta.push({ clave: "enlaces", texto: "Generar los enlaces", etapa: "preparacion" });
    const ap = e.aprobacion?.estado ?? "sin_aprobar";
    if (ap !== "aprobado" && ap !== "cambio_despues") falta.push({ clave: "aprobacion", texto: "Anotar la aprobación del cliente", etapa: "revision" });
    if (mailchimp && (!s.borrador || st === "borrado")) falta.push({ clave: "borrador", texto: "Crear el borrador en Mailchimp", etapa: "salida" });
  }

  const avisos: AvisoDelEnvio[] = [];
  const dia = diaDeSalida(s);
  if (!salio && ES_FECHA.test(dia) && dia < opciones.hoy) avisos.push({ clave: "fecha_pasada", texto: "La fecha ya pasó y no salió" });
  // Con la fecha ya vencida basta ese aviso: primero hay que ponerle otra.
  else if (saleTrasElCierre(e, s)) avisos.push({ clave: "tras_el_cierre", texto: `Sale el ${fechaCorta(dia)}, después del cierre del campo (${fechaCorta(e.cierre)})` });
  if (e.aprobacion?.estado === "cambio_despues") avisos.push({ clave: "cambio_despues", texto: "El correo cambió después de aprobarlo" });
  if (st === "borrado") avisos.push({ clave: "borrado", texto: "El borrador se borró en Mailchimp" });
  // M1: la revisión de Mailchimp del borrador sin enviar (lo que su botón Send bloquearía o advertiría).
  const rmc = s.borrador?.mailchimp?.revision;
  if (!salio && rmc && rmc.observaciones.length) {
    const errores = rmc.observaciones.filter((o) => o.tipo === "error").length;
    avisos.push({
      clave: "mailchimp",
      texto: errores
        ? `Mailchimp no lo deja enviar: ${errores} ${errores === 1 ? "error" : "errores"} en el borrador`
        : `Mailchimp observa ${rmc.observaciones.length} ${rmc.observaciones.length === 1 ? "punto" : "puntos"} del borrador`,
    });
  }
  if (s.kind === "invitacion" && salio && e.ingresos) {
    const n = e.ingresos.personas;
    avisos.push({ clave: "ingresos", texto: `${formatoConteo(n)} ${n === 1 ? "persona entró después y no la recibió" : "personas entraron después y no la recibieron"}` });
  }
  if (recordatorio && !salio && mailchimp) {
    if (!e.contactos.leido_en) avisos.push({ clave: "sin_lectura", texto: "Quién respondió nunca se leyó" });
    // Sin cifra y con hora: la lectura es de la lista anterior.
    else if (e.contactos.respondieron == null || lecturaVieja(e, s, opciones.ahora)) avisos.push({ clave: "lectura_vieja", texto: "Quién respondió no está al día" });
  }

  let estado: EstadoDeEnvio;
  if (salio) {
    const salida = salioEn(s) ?? NaN;
    const leido = Date.parse(e.contactos.leido_en);
    estado = Number.isFinite(salida) && Number.isFinite(leido) && leido > salida ? "medido" : "enviado";
  } else if (st === "schedule") estado = "programado";
  else if (mailchimp && s.borrador && st !== "borrado") estado = "en_mailchimp";
  else if (!mailchimp && opciones.exportadoEn) estado = "exportado";
  else estado = falta.some((f) => f.clave !== "borrador") ? "en_preparacion" : "listo";

  return { estado, rotulo: ROTULO_DEL_ESTADO[estado], tono: TONO_DEL_ESTADO[estado], falta, avisos, llegaA: llegaATexto(s) };
}
