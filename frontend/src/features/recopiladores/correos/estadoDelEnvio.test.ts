import { describe, expect, test } from "vitest";

import { normalizarEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../api/mailchimpRuta";
import { fechasTrasElCierre, leerEnvio, programadosTrasElCierre } from "./estadoDelEnvio";

const LISTO = { listo: true, errores: 0, avisos: 0, bloquea_audiencia: [] };

function campana(cambio: Record<string, unknown> = {}, envios?: unknown[]): EstadoDeLaRuta {
  return normalizarEstadoDeLaRuta({
    campaign_id: "est", nombre: "Estudiantes", plataforma: "mailchimp", etiqueta_publico: "Estudiantes",
    contactos: { importados: 10, efectivos: 10, con_enlace: 10, respondieron: 4, leido_en: "2026-12-10T09:40:00-05:00" },
    aprobacion: { estado: "aprobado", aprobado_en: "2026-12-09" },
    envios: envios ?? [
      { send_id: "invitacion", kind: "invitacion", label: "Invitación", date: "2026-12-07", revision: LISTO,
        llega_a: { personas: 10, segun: "lista" },
        borrador: { mailchimp_campaign_id: "a", at: "2026-12-06T10:00:00Z", mailchimp: { estado: "sent", send_time: "2026-12-07T13:00:00Z", emails_sent: 10 } } },
      { send_id: "recordatorio-1", kind: "recordatorio", label: "Recordatorio 1", date: "2026-12-12", revision: LISTO,
        llega_a: { personas: 6, segun: "lectura" } },
    ],
    ...cambio,
  });
}

const OP = { hoy: "2026-12-10", ahora: new Date("2026-12-10T15:00:00Z") };

describe("estado de un envío", () => {
  test("la invitación que salió y se midió después; el recordatorio listo, con a cuántos llega", () => {
    const e = campana();
    const inv = leerEnvio(e, e.envios[0], OP);
    expect(inv.rotulo).toBe("Enviado");
    expect(inv.falta).toEqual([]);
    const r = leerEnvio(e, e.envios[1], OP);
    expect(r.rotulo).toBe("Listo para salir");
    expect(r.falta.map((f) => f.clave)).toEqual(["borrador"]);
    expect(r.llegaA).toBe("6 personas");
    expect(r.avisos).toEqual([]);
  });

  test("enviado sin una lectura posterior no está medido", () => {
    const e = campana({ contactos: { importados: 10, efectivos: 10, con_enlace: 10, respondieron: 0, leido_en: "2026-12-07T10:00:00Z" } });
    expect(leerEnvio(e, e.envios[0], OP).rotulo).toBe("Enviado");
  });

  test("un recordatorio con la lectura anterior a la invitación avisa; sin lectura, no hay cifra", () => {
    const e = campana({ contactos: { importados: 10, efectivos: 10, con_enlace: 10, respondieron: 0, leido_en: "2026-12-07T10:00:00Z" } });
    expect(leerEnvio(e, e.envios[1], OP).avisos.map((a) => a.clave)).toEqual(["lectura_vieja"]);
    // Con otra lista, la hora de lectura es la anterior y no hay cifra: no dice que nunca se leyó.
    const otra = campana({ contactos: { importados: 10, efectivos: 10, con_enlace: 10, respondieron: null, leido_en: "2026-12-10T09:40:00-05:00" } });
    expect(leerEnvio(otra, otra.envios[1], OP).avisos.map((a) => a.clave)).toEqual(["lectura_vieja"]);
    const sin = campana({ contactos: { importados: 10, efectivos: 10, con_enlace: 10 } }, [
      { send_id: "recordatorio-1", kind: "recordatorio", label: "R1", date: "2026-12-12", revision: LISTO, llega_a: { personas: null, segun: "sin_lectura" } },
    ]);
    const r = leerEnvio(sin, sin.envios[0], OP);
    expect(r.avisos.map((a) => a.clave)).toEqual(["sin_lectura"]);
    expect(r.llegaA).toBe("Sin dato");
  });

  test("lo que falta va en orden y deja el envío en preparación; fecha pasada y cambio después de aprobar avisan", () => {
    const e = campana({ aprobacion: { estado: "cambio_despues", aprobado_en: "2026-12-01" }, contactos: { importados: 10, efectivos: 10, con_enlace: 7, respondieron: 4, leido_en: "2026-12-10T09:40:00-05:00" } }, [
      { send_id: "recordatorio-1", kind: "recordatorio", label: "R1", date: "2026-12-08", revision: { listo: false, errores: 2, avisos: 0, bloquea_audiencia: [] }, llega_a: { personas: 6, segun: "lectura" } },
      { send_id: "recordatorio-2", kind: "recordatorio", label: "R2", date: "", revision: LISTO, llega_a: { personas: 6, segun: "lectura" } },
    ]);
    const r1 = leerEnvio(e, e.envios[0], OP);
    expect(r1.rotulo).toBe("En preparación");
    expect(r1.falta.map((f) => f.texto)).toEqual(["Corregir 2 puntos del correo", "Generar los enlaces", "Crear el borrador en Mailchimp"]);
    expect(r1.avisos.map((a) => a.clave)).toEqual(["fecha_pasada", "cambio_despues"]);
    expect(leerEnvio(e, e.envios[1], OP).falta[0].texto).toBe("Ponerle fecha");
  });

  test("Mailchimp: borrador creado y programado; SurveyMonkey: exportado, sin pedir borrador", () => {
    const base = { send_id: "recordatorio-1", kind: "recordatorio", label: "R1", date: "2026-12-12", revision: LISTO, llega_a: { personas: 6, segun: "lectura" } };
    const e = campana({}, [
      { ...base, borrador: { mailchimp_campaign_id: "b", at: "2026-12-10T10:00:00Z", mailchimp: { estado: "save", send_time: "", emails_sent: null } } },
      { ...base, send_id: "recordatorio-2", borrador: { mailchimp_campaign_id: "c", at: "2026-12-10T10:00:00Z", mailchimp: { estado: "schedule", send_time: "2026-12-12T13:00:00Z", emails_sent: null } } },
    ]);
    expect(leerEnvio(e, e.envios[0], OP).rotulo).toBe("Borrador en Mailchimp");
    expect(leerEnvio(e, e.envios[1], OP).rotulo).toBe("Programado");
    const sm = campana({ plataforma: "surveymonkey" }, [base]);
    expect(leerEnvio(sm, sm.envios[0], OP).rotulo).toBe("Listo para salir");
    expect(leerEnvio(sm, sm.envios[0], OP).falta).toEqual([]);
    expect(leerEnvio(sm, sm.envios[0], { ...OP, exportadoEn: "2026-12-10T10:00:00Z" }).rotulo).toBe("Exportado");
  });

  test("la revisión de Mailchimp de un borrador sin enviar avisa con cuántos errores u observaciones", () => {
    const base = { send_id: "recordatorio-1", kind: "recordatorio", label: "R1", date: "2026-12-12", revision: LISTO, llega_a: { personas: 6, segun: "lectura" } };
    const conRev = (observaciones: unknown[], listo: boolean) => ({ ...base, borrador: { mailchimp_campaign_id: "b", at: "2026-12-10T10:00:00Z",
      mailchimp: { estado: "save", send_time: "", emails_sent: null, revision: { listo, observaciones } } } });
    const e = campana({}, [
      conRev([{ tipo: "error", titulo: "From email", detalle: "Domain not verified" }], false),
      conRev([{ tipo: "warning", titulo: "Preview text", detalle: "" }], true),
      conRev([], true),
    ]);
    expect(leerEnvio(e, e.envios[0], OP).avisos.map((a) => a.texto)).toEqual(["Mailchimp no lo deja enviar: 1 error en el borrador"]);
    expect(leerEnvio(e, e.envios[1], OP).avisos.map((a) => a.texto)).toEqual(["Mailchimp observa 1 punto del borrador"]);
    expect(leerEnvio(e, e.envios[2], OP).avisos).toEqual([]);
  });
});

describe("envíos frente al cierre del campo", () => {
  const conRecordatorio = (cierre: string, date: string, mailchimp?: Record<string, unknown>) => campana({ cierre }, [
    { send_id: "recordatorio-1", kind: "recordatorio", label: "Recordatorio 1", date, revision: LISTO, llega_a: { personas: 6, segun: "lectura" },
      ...(mailchimp ? { borrador: { mailchimp_campaign_id: "b", at: "2026-12-09T10:00:00Z", mailchimp } } : {}) },
  ]);
  const claves = (e: EstadoDeLaRuta) => leerEnvio(e, e.envios[0], OP).avisos.map((a) => a.clave);

  test("avisa si sale después del último día, no si sale ese mismo día ni sin plan de campo", () => {
    const tarde = conRecordatorio("2026-12-11", "2026-12-12");
    expect(leerEnvio(tarde, tarde.envios[0], OP).avisos.map((a) => a.texto)).toEqual(["Sale el 12 dic, después del cierre del campo (11 dic)"]);
    expect(claves(conRecordatorio("2026-12-12", "2026-12-12"))).toEqual([]);
    expect(claves(conRecordatorio("", "2026-12-12"))).toEqual([]);
  });

  test("manda la hora programada en Mailchimp sobre la fecha del plan, en hora de Lima", () => {
    // 02:00 UTC del 12 todavía es 11 en Lima.
    expect(claves(conRecordatorio("2026-12-11", "2026-12-14", { estado: "schedule", send_time: "2026-12-12T02:00:00Z", emails_sent: 0 }))).toEqual([]);
    const e = conRecordatorio("2026-12-11", "2026-12-09", { estado: "schedule", send_time: "2026-12-12T15:00:00Z", emails_sent: 0 });
    // La fecha del plan ya pasó, pero está programado: no se avisa que no salió.
    expect(claves(e)).toEqual(["tras_el_cierre"]);
    expect(programadosTrasElCierre(e)).toBe("El campo cierra el 11 dic y este envío sigue programado en Mailchimp para después: Recordatorio 1. Se cancela en Mailchimp.");
  });

  test("lo que ya salió o quedó en borrador no se cancela", () => {
    expect(programadosTrasElCierre(conRecordatorio("2026-12-11", "2026-12-12", { estado: "save", send_time: "", emails_sent: 0 }))).toBe("");
    expect(claves(conRecordatorio("2026-12-11", "2026-12-12", { estado: "sent", send_time: "2026-12-12T15:00:00Z", emails_sent: 6 }))).toEqual([]);
  });
});

test("las fechas del texto que pasan del cierre se leen del envío que se mira", () => {
  const punto = (detail: string) => ({ code: "field_dates", status: "warning", title: "Fechas del campo", detail, block_id: null });
  const e = campana({}, [
    { send_id: "invitacion", kind: "invitacion", label: "Invitación", date: "", revision: { ...LISTO, puntos: [punto("De la invitación.")] } },
    { send_id: "r1", kind: "recordatorio", label: "Recordatorio 1", date: "", revision: { ...LISTO, puntos: [{ ...punto("Otro."), code: "subject" }] } },
  ]);
  expect(fechasTrasElCierre(e, "invitacion")).toEqual(["De la invitación."]);
  expect(fechasTrasElCierre(e, "r1")).toEqual([]);
  expect(fechasTrasElCierre(null, null)).toEqual([]);
});
