import { describe, expect, test } from "vitest";

import { normalizarEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { avance, bloqueosDeLaCarga, pasoAbierto, pasosDeLaRuta, rotuloDelBorrador, type IdDePaso } from "./modeloRuta";

/** Una campaña recién creada: nada conectado ni importado. */
function nueva(cambio: Record<string, unknown> = {}): EstadoDeLaRuta {
  return normalizarEstadoDeLaRuta({
    campaign_id: "invitacion",
    nombre: "Invitación",
    plataforma: "mailchimp",
    etiqueta_publico: "Estudiantes",
    envios: [
      { send_id: "s1", kind: "invitacion", label: "Invitación", date: "2026-12-10", revision: { listo: true, errores: 0, avisos: 0, bloquea_audiencia: [] } },
      { send_id: "s2", kind: "recordatorio", label: "Recordatorio 1", date: "2026-12-13", revision: { listo: true, errores: 0, avisos: 0, bloquea_audiencia: [] } },
    ],
    ...cambio,
  });
}

/** Todo listo hasta la carga. */
function cargada(cambio: Record<string, unknown> = {}): EstadoDeLaRuta {
  return nueva({
    conexiones: { mailchimp: { conectado: true, masked: "abcd…us21", error: false }, kobo: { conectado: true } },
    audiencia: { list_id: "L1", nombre: "Estudio 2026", contactos: 120, existe: true, opciones: [] },
    remitente: { from_name: "Equipo del estudio", reply_to: "estudio@ejemplo.org" },
    remitente_verificado: true,
    contactos: { importados: 120, efectivos: 118, con_enlace: 118, respondieron: null },
    encuesta: { plataforma: "kobo", nombre: "Encuesta 2026" },
    aprobacion: { estado: "aprobado", aprobado_en: "2026-12-09" },
    carga: { list_id: "L1", tag: "Estudiantes", recipients: 118, created: 118, updated: 0, failed: 0, at: "2026-12-09T14:00:00Z" },
    ...cambio,
  });
}

const estados = (e: EstadoDeLaRuta) => Object.fromEntries(pasosDeLaRuta(e).map((p) => [p.id, p.estado])) as Record<IdDePaso, string>;

describe("pasos de Envío por Mailchimp", () => {
  test("una campaña nueva abre en la conexión y lo que depende de ella espera", () => {
    const e = nueva();
    const s = estados(e);
    expect(s.conexion).toBe("falta");
    expect(s.audiencia).toBe("espera");
    expect(s.carga).toBe("espera");
    expect(s.envios).toBe("espera");
    expect(pasoAbierto(pasosDeLaRuta(e), null)).toBe("conexion");
  });

  test("los recordatorios suman el paso de quién respondió; sin recordatorios no está", () => {
    expect(pasosDeLaRuta(nueva()).map((p) => p.id)).toContain("respuestas");
    const solo = nueva({ envios: [{ send_id: "s1", kind: "invitacion", label: "Invitación" }] });
    expect(pasosDeLaRuta(solo).map((p) => p.id)).not.toContain("respuestas");
  });

  test("con la carga hecha, lo siguiente es el borrador", () => {
    const e = cargada();
    const s = estados(e);
    expect(s.carga).toBe("hecho");
    expect(s.envios).toBe("falta");
    expect(s.respuestas).toBe("falta");
    expect(pasoAbierto(pasosDeLaRuta(e), null)).toBe("envios");
    expect(avance(pasosDeLaRuta(e))).toEqual({ hechos: 7, total: 9 });
  });

  test("si la lista cambió después de la carga, la carga pide repetirse y los borradores esperan", () => {
    const s = estados(cargada({ carga_desfasada: true }));
    expect(s.carga).toBe("aviso");
    expect(s.envios).toBe("espera");
  });

  test("una carga a otra audiencia no cuenta", () => {
    expect(estados(cargada({ carga: { list_id: "OTRA", tag: "x", recipients: 1 } })).carga).toBe("falta");
  });

  test("faltan enlaces: la encuesta avisa cuántos y la carga espera", () => {
    const s = estados(cargada({ contactos: { importados: 120, efectivos: 118, con_enlace: 100 } }));
    expect(s.encuesta).toBe("aviso");
    expect(s.carga).toBe("espera");
    const paso = pasosDeLaRuta(cargada({ contactos: { importados: 120, efectivos: 118, con_enlace: 100 } })).find((p) => p.id === "encuesta");
    expect(paso?.resumen).toContain("18 personas sin enlace");
  });

  test("remitente de un dominio sin verificar es un aviso, no un bloqueo", () => {
    expect(estados(cargada({ remitente_verificado: false })).remitente).toBe("aviso");
    expect(estados(cargada({ remitente: { from_name: "", reply_to: "x" } })).remitente).toBe("falta");
  });

  test("la clave rechazada pide pegar una vigente", () => {
    const e = cargada({ conexiones: { mailchimp: { conectado: true, error: true } } });
    const p = pasosDeLaRuta(e).find((x) => x.id === "conexion");
    expect(p?.estado).toBe("falta");
    expect(p?.resumen).toMatch(/clave/);
  });

  test("borradores: todos creados es hecho; el estado de Mailchimp se nombra", () => {
    const b = (estado: string) => ({ mailchimp_campaign_id: "c", edit_url: "", at: "2026-12-09", mailchimp: { estado } });
    const e = cargada({
      contactos: { importados: 120, efectivos: 118, con_enlace: 118, respondieron: 30 },
      envios: [
        { send_id: "s1", kind: "invitacion", label: "Invitación", borrador: b("sent") },
        { send_id: "s2", kind: "recordatorio", label: "Recordatorio 1", borrador: b("schedule") },
      ],
    });
    expect(estados(e).envios).toBe("hecho");
    expect(estados(e).respuestas).toBe("hecho");
    expect(e.envios.map(rotuloDelBorrador)).toEqual(["Enviado", "Programado en Mailchimp"]);
    expect(pasosDeLaRuta(e).find((p) => p.id === "envios")?.resumen).toBe("2 de 2 envíos con borrador, 1 enviado.");
  });

  test("un borrador que se borró en Mailchimp no cuenta", () => {
    const e = cargada({ envios: [{ send_id: "s1", kind: "invitacion", label: "Invitación", borrador: { mailchimp_campaign_id: "c", mailchimp: { estado: "borrado" } } }] });
    expect(estados(e).envios).toBe("falta");
    expect(rotuloDelBorrador(e.envios[0])).toBe("Borrado en Mailchimp");
  });

  test("los bloqueos de la carga salen una vez aunque los repitan varios envíos", () => {
    const rev = { listo: false, errores: 1, bloquea_audiencia: [{ code: "tags_have_columns", detalle: "El correo usa *|CARRERA|*." }] };
    const e = cargada({ envios: [{ send_id: "a", kind: "invitacion", revision: rev }, { send_id: "b", kind: "recordatorio", revision: rev }] });
    expect(bloqueosDeLaCarga(e)).toEqual([{ code: "tags_have_columns", detalle: "El correo usa *|CARRERA|*." }]);
    expect(estados(e).revision).toBe("falta");
  });

  test("el paso pedido en la dirección se abre aunque no sea el siguiente; uno desconocido no", () => {
    const pasos = pasosDeLaRuta(cargada());
    expect(pasoAbierto(pasos, "remitente")).toBe("remitente");
    expect(pasoAbierto(pasos, "otro")).toBe("envios");
  });
});

describe("normalizarEstadoDeLaRuta", () => {
  test("una respuesta vacía no rompe y deja todo sin hacer", () => {
    const e = normalizarEstadoDeLaRuta(null);
    expect(e.conexiones.mailchimp.conectado).toBe(false);
    expect(e.envios).toEqual([]);
    expect(e.dominios).toBeNull();
    expect(e.seguimiento.tag).toBe("Respondió");
  });

  test("la URL del borrador solo se acepta si es de Mailchimp", () => {
    const e = normalizarEstadoDeLaRuta({
      envios: [
        { send_id: "a", borrador: { mailchimp_campaign_id: "c1", edit_url: "https://us21.admin.mailchimp.com/campaigns/edit?id=1" } },
        { send_id: "b", borrador: { mailchimp_campaign_id: "c2", edit_url: "https://otro.ejemplo/x" } },
      ],
    });
    expect(e.envios[0].borrador?.edit_url).toMatch(/admin\.mailchimp\.com/);
    expect(e.envios[1].borrador?.edit_url).toBe("");
  });
});

describe("respuestas del backend con nulos de R", () => {
  test("`{}` en carga, borrador y nombre no cuentan como hechos", () => {
    const e = normalizarEstadoDeLaRuta({
      audiencia: { list_id: "", nombre: {}, contactos: {}, existe: {} },
      carga: {},
      dominios: {},
      envios: [{ send_id: "invitacion", kind: "invitacion", label: "Invitación", borrador: {} }],
      aprobacion: { estado: "sin_aprobar", aprobado_en: {} },
    });
    expect(e.carga).toBeNull();
    expect(e.audiencia.nombre).toBeNull();
    expect(e.dominios).toBeNull();
    expect(e.envios[0].borrador).toBeNull();
    const s = Object.fromEntries(pasosDeLaRuta(e).map((p) => [p.id, p.estado]));
    expect(s.carga).toBe("espera");
    expect(s.envios).toBe("espera");
  });
});
