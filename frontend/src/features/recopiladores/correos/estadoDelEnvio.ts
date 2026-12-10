// El estado de un envío de la campaña de correo (la invitación o un recordatorio), con un solo vocabulario para la
// tabla de envíos de Preparación, el calendario y Envío por Mailchimp (propuesta R3 del diagnóstico del correo,
// 2026-12-10). Puro: sale del estado de la campaña que lee Envío por Mailchimp (`api/mailchimpRuta.ts`).
//
// Un envío avanza por un solo recorrido:
//   En preparación → Listo → En Mailchimp (o Exportado, en SurveyMonkey) → Programado → Enviado → Medido
// y aparte lleva avisos que no cambian su estado: la fecha ya pasó sin que saliera, el correo cambió después de
// aprobarlo, o quién respondió no está al día para un recordatorio.
//
// "Medido" es un envío que salió y cuya lectura de quién respondió es posterior a su salida: la cifra de respuestas
// ya incluye lo que trajo. La app no envía ni programa (ADR 0110 §2): "Programado" y "Enviado" los lee de Mailchimp.

import type { EnvioDeLaRuta, EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { formatoConteo } from "../../../lib/formatoNumero";

export type EstadoDeEnvio = "en_preparacion" | "listo" | "en_mailchimp" | "exportado" | "programado" | "enviado" | "medido";

export const ROTULO_DEL_ESTADO: Readonly<Record<EstadoDeEnvio, string>> = {
  en_preparacion: "En preparación",
  listo: "Listo para salir",
  en_mailchimp: "Borrador en Mailchimp",
  exportado: "Exportado",
  programado: "Programado",
  enviado: "Enviado",
  medido: "Medido",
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

export type AvisoDelEnvio = { clave: "fecha_pasada" | "cambio_despues" | "lectura_vieja" | "sin_lectura" | "borrado" | "mailchimp"; texto: string };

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

function salioEn(s: EnvioDeLaRuta): number | null {
  const mc = s.borrador?.mailchimp;
  if (mc?.estado !== "sent" && mc?.estado !== "sending") return null;
  const t = Date.parse(mc.send_time);
  return Number.isFinite(t) ? t : null;
}

function enviado(s: EnvioDeLaRuta, enviadoEn: string | null | undefined): boolean {
  const st = s.borrador?.mailchimp?.estado;
  return st === "sent" || st === "sending" || Boolean(enviadoEn);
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
  if (s.llega_a.segun === "sin_lectura") return "Falta leer quién respondió";
  return "Sin lista";
}

/**
 * El estado de un envío. `exportadoEn` es la hora en que se exportó su paquete (SurveyMonkey o HTML) y `enviadoEn`
 * la que Monitoreo leyó de Mailchimp, del registro de la campaña; ambos opcionales.
 */
export function leerEnvio(
  e: EstadoDeLaRuta,
  s: EnvioDeLaRuta,
  opciones: { hoy: string; ahora: Date; exportadoEn?: string | null; enviadoEn?: string | null },
): LecturaDelEnvio {
  const mailchimp = e.plataforma !== "surveymonkey";
  const recordatorio = s.kind === "recordatorio";
  const st = s.borrador?.mailchimp?.estado ?? (s.borrador ? "desconocido" : null);
  const yaSalio = enviado(s, opciones.enviadoEn);

  const falta: FaltaDelEnvio[] = [];
  if (!yaSalio) {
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
  if (!yaSalio && ES_FECHA.test(s.date) && s.date < opciones.hoy) avisos.push({ clave: "fecha_pasada", texto: "La fecha ya pasó y no salió" });
  if (e.aprobacion?.estado === "cambio_despues") avisos.push({ clave: "cambio_despues", texto: "El correo cambió después de aprobarlo" });
  if (st === "borrado") avisos.push({ clave: "borrado", texto: "El borrador se borró en Mailchimp" });
  // M1: la revisión de Mailchimp del borrador sin enviar (lo que su botón Send bloquearía o advertiría).
  const rmc = s.borrador?.mailchimp?.revision;
  if (!yaSalio && rmc && rmc.observaciones.length) {
    const errores = rmc.observaciones.filter((o) => o.tipo === "error").length;
    avisos.push({
      clave: "mailchimp",
      texto: errores
        ? `Mailchimp no lo deja enviar: ${errores} ${errores === 1 ? "error" : "errores"} en el borrador`
        : `Mailchimp observa ${rmc.observaciones.length} ${rmc.observaciones.length === 1 ? "punto" : "puntos"} del borrador`,
    });
  }
  if (recordatorio && !yaSalio && mailchimp) {
    if (e.contactos.respondieron == null || !e.contactos.leido_en) avisos.push({ clave: "sin_lectura", texto: "Quién respondió nunca se leyó" });
    else if (lecturaVieja(e, s, opciones.ahora)) avisos.push({ clave: "lectura_vieja", texto: "Quién respondió no está al día" });
  }

  let estado: EstadoDeEnvio;
  if (yaSalio) {
    const salida = salioEn(s) ?? (opciones.enviadoEn ? Date.parse(opciones.enviadoEn) : NaN);
    const leido = Date.parse(e.contactos.leido_en);
    estado = Number.isFinite(salida) && Number.isFinite(leido) && leido > salida ? "medido" : "enviado";
  } else if (st === "schedule") estado = "programado";
  else if (mailchimp && s.borrador && st !== "borrado") estado = "en_mailchimp";
  else if (!mailchimp && opciones.exportadoEn) estado = "exportado";
  else estado = falta.some((f) => f.clave !== "borrador") ? "en_preparacion" : "listo";

  return { estado, rotulo: ROTULO_DEL_ESTADO[estado], tono: TONO_DEL_ESTADO[estado], falta, avisos, llegaA: llegaATexto(s) };
}
