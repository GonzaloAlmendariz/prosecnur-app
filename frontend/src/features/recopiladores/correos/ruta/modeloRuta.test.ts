import { describe, expect, test } from "vitest";

import { normalizarEstadoDeLaRuta, type EstadoDeLaRuta } from "../../../../api/mailchimpRuta";
import { avance, bloqueosDeLaCarga, campanaEnviada, borradorConOtraEtiqueta, destinatariosDelEnvio, pasoAbierto, pasosDeLaRuta, rotuloDelBorrador, type IdDePaso } from "./modeloRuta";
import { leerEnvio } from "../estadoDelEnvio";
import { textoDeIngresos } from "./InvitacionDeIngresos";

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

  test("con todos los envíos enviados, la salida está hecha aunque la lista cambie después", () => {
    const enviado = { enviado_at: "2026-12-10T14:00:00", borrador: null };
    const envios = [{ send_id: "s1", kind: "invitacion", label: "Invitación", ...enviado }, { send_id: "s2", kind: "recordatorio", label: "Recordatorio 1", ...enviado }];
    const e = cargada({ carga_desfasada: true, envios });
    const pasos = pasosDeLaRuta(e);
    expect(campanaEnviada(e)).toBe(true);
    expect([estados(e).carga, estados(e).envios, estados(e).respuestas]).toEqual(["hecho", "hecho", "hecho"]);
    expect(pasos.find((p) => p.id === "envios")?.resumen).toBe("2 de 2 envíos enviados.");
    expect(pasoAbierto(pasos, null, true)).toBe("envios");
    expect(rotuloDelBorrador(e.envios[0])).toBe("Enviado");
  });

  test("con la invitación enviada y la carga vieja, los borradores esperan pero dicen lo que ya salió", () => {
    const e = cargada({ carga_desfasada: true, envios: [
      { send_id: "s1", kind: "invitacion", label: "Invitación", enviado_at: "2026-12-10T14:00:00" }, { send_id: "s2", kind: "recordatorio", label: "Recordatorio 1" },
    ] });
    const paso = pasosDeLaRuta(e).find((p) => p.id === "envios");
    expect([paso?.estado, paso?.resumen]).toEqual(["espera", "1 de 2 enviado. El siguiente se crea después de subir los contactos."]);
  });

  test("quien entró después de la invitación reabre la salida, y su borrador se describe", () => {
    const enviado = { enviado_at: "2026-12-10T14:00:00", borrador: null };
    const envios = [{ send_id: "s1", kind: "invitacion", label: "Invitación", ...enviado }];
    const e = cargada({ envios, ingresos: { personas: 12, por_cargar: 0, sin_borrador: 12, borrador: null } });
    expect(campanaEnviada(e)).toBe(false);
    const paso = pasosDeLaRuta(e).find((p) => p.id === "envios");
    expect([paso?.estado, paso?.resumen]).toEqual(["aviso", "1 de 1 envío con borrador, 1 enviado, 12 personas sin la invitación."]);
    expect(leerEnvio(e, e.envios[0], { hoy: "2026-12-11", ahora: new Date() }).avisos[0].texto).toBe("12 personas entraron después y no la recibieron");
    expect(textoDeIngresos(e.ingresos!)).toBe("12 personas entraron a la lista después y no recibieron la invitación. Su primer correo sería un recordatorio.");
    const con = cargada({ envios, ingresos: { personas: 1, por_cargar: 0, sin_borrador: 0, borrador: { mailchimp_campaign_id: "a", estado: "save", at: "2026-12-11T09:00:00-05:00", personas: 1, edit_url: "javascript:alert(1)" } } });
    expect(con.ingresos?.borrador?.edit_url).toBe("");
    expect(textoDeIngresos(con.ingresos!)).toMatch(/^1 persona entró .* Su borrador, creado el .*, todavía no sale\.$/);
    expect(cargada({ envios, ingresos: {} }).ingresos).toBeNull();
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

describe("destinatarios de cada envío", () => {
  const ahora = new Date("2026-12-12T12:00:00Z");
  const con = (contactos: Record<string, unknown>, envios?: unknown[]) => cargada({
    contactos: { importados: 120, efectivos: 118, con_enlace: 118, ...contactos },
    ...(envios ? { envios } : {}),
  });

  test("la invitación va a todo el público; el recordatorio, a quien no tiene la etiqueta de respondió", () => {
    const e = con({ respondieron: 10, leido_en: "2026-12-12T09:00:00Z" });
    expect(destinatariosDelEnvio(e, e.envios[0], ahora)).toEqual({ texto: 'Va a todos los que tienen la etiqueta "Estudiantes".', aviso: null });
    const r = destinatariosDelEnvio(e, e.envios[1], ahora);
    expect(r.texto).toBe('Va a quienes tienen la etiqueta "Estudiantes" y no la etiqueta "Respondió".');
    expect(r.aviso).toBeNull();
  });

  test("sin leer quién respondió, el recordatorio avisa que le llegaría a todos", () => {
    const e = con({ respondieron: null });
    expect(destinatariosDelEnvio(e, e.envios[1], ahora).aviso).toMatch(/marca en Mailchimp a quienes ya respondieron/);
  });

  test("una lectura de hace más de un día o de antes del último envío pide actualizar antes de pulsar Send", () => {
    const vieja = con({ respondieron: 10, leido_en: "2026-12-10T09:00:00Z" });
    expect(destinatariosDelEnvio(vieja, vieja.envios[1], ahora).aviso).toMatch(/hace más de un día/);
    const base = cargada();
    const envios = [
      { ...base.envios[0], borrador: { mailchimp_campaign_id: "c1", web_id: "1", edit_url: "", list_id: "L1", subject: "", at: "", mailchimp: { estado: "sent", send_time: "2026-12-12T10:00:00Z" } } },
      base.envios[1],
    ];
    const antes = con({ respondieron: 10, leido_en: "2026-12-12T09:00:00Z" }, envios);
    expect(destinatariosDelEnvio(antes, antes.envios[1], ahora).aviso).toMatch(/antes del último envío/);
  });

  test("el envío que ya salió no repite avisos", () => {
    const base = cargada();
    const envios = [base.envios[0], { ...base.envios[1], borrador: { mailchimp_campaign_id: "c2", web_id: "2", edit_url: "", list_id: "L1", subject: "", at: "", mailchimp: { estado: "sent", send_time: "2026-12-11T10:00:00Z" } } }];
    const e = con({ respondieron: null }, envios);
    expect(destinatariosDelEnvio(e, e.envios[1], ahora).aviso).toBeNull();
  });

  test("la invitación de una ronda nueva dice que deja fuera a quienes ya respondieron", () => {
    const e = con({}, [{ send_id: "s1", kind: "invitacion", label: "Invitación", excluye: "Respondió / Estudiantes / ronda 2" }]);
    expect(destinatariosDelEnvio(e, e.envios[0], ahora).texto).toBe('Va a quienes tienen la etiqueta "Estudiantes" y todavía no respondieron.');
  });

  test("un borrador creado para otra etiqueta se marca mientras no haya salido", () => {
    const b = (cambio: Record<string, unknown>, estado: string) => con({}, [{
      send_id: "s1", kind: "invitacion", label: "Invitación",
      borrador: { mailchimp_campaign_id: "c1", web_id: "1", edit_url: "", list_id: "L1", subject: "", at: "", ...cambio, mailchimp: { estado } },
    }]).envios[0];
    expect(borradorConOtraEtiqueta(b({ otra_etiqueta: true }, "schedule"))).toBe(true);
    expect(borradorConOtraEtiqueta(b({ otra_etiqueta: true }, "sent"))).toBe(false);
    expect(borradorConOtraEtiqueta(b({ otra_etiqueta: false }, "save"))).toBe(false);
  });
});

describe("la carga cuenta a quienes se cargan", () => {
  test("un correo en dos públicos sin decidir deja la carga con aviso", () => {
    const e = cargada({ contactos: { importados: 120, efectivos: 118, con_enlace: 118, se_cargan: 116, sin_decidir: 2 } });
    const carga = pasosDeLaRuta(e).find((p) => p.id === "carga");
    expect(carga?.estado).toBe("aviso");
    expect(carga?.resumen).toBe("2 correos están en dos públicos y falta elegir su encuesta.");
  });
});

test("un borrador que ya no coincide con el correo deja el paso por revisar", () => {
  const con = (borrador: Record<string, unknown>) => pasosDeLaRuta(cargada({
    envios: [{ send_id: "s1", kind: "invitacion", label: "Invitación", borrador: { mailchimp_campaign_id: "mc1", at: "2026-12-09T10:00:00Z", ...borrador } }],
  })).find((p) => p.id === "envios");
  const diferencias = [{ campo: "asunto", antes: "A", ahora: "B" }];
  expect(con({ mailchimp: { estado: "save" } })?.estado).toBe("hecho");
  expect(con({ mailchimp: { estado: "save" }, diferencias })).toMatchObject({ estado: "aviso", resumen: "1 de 1 envío con borrador, 1 desactualizado." });
  expect(con({ mailchimp: { estado: "sent" }, diferencias })?.estado).toBe("hecho");
});
