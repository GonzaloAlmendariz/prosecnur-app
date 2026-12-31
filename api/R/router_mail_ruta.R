# router_mail_ruta.R — Material de campo › Correo › Entrega › Envío por Mailchimp: el recorrido de una campaña de
# Mailchimp en un solo lugar. La lógica vive en collection_mail_mailchimp_ruta.R y, para Kobo, en
# collection_mail_kobo.R.
#
#   GET  /api/recopiladores/mail-sync/ruta?campaign_id=     qué está hecho y qué falta (sin correos)
#   PUT  /api/recopiladores/mail-sync/remitente              remitente y datos del pie, en el proyecto
#   POST /api/recopiladores/mail-sync/audiences              crear una audiencia nueva en Mailchimp
#   GET  /api/recopiladores/mail-sync/audience/cambios      quiénes entran y salen de la etiqueta antes de cargar
#   PUT  /api/recopiladores/mail-sync/audience/publico      qué público recibe un correo que está en dos
#   PUT  /api/recopiladores/mail-sync/audience/rechazos     incluir o dejar fuera a quienes rechazaron
#   GET  /api/recopiladores/mail-sync/destinatarios         la lista frente a quienes recibirían el envío
#   POST /api/recopiladores/mail-sync/destinatarios/corregir y /deshacer
#   POST /api/recopiladores/mail-sync/ingresos             la invitación para quienes entraron a la lista después
#   POST /api/recopiladores/mail-sync/borrador/eliminar     borrar un borrador que creó la app
#   GET  /api/recopiladores/mail-contacts/cuenta            de las filas de la lista a quienes reciben la invitación
#   GET  /api/recopiladores/mail-contacts/persona           la ficha de una persona: enlace, respuesta y envíos
#   PUT  /api/recopiladores/mail-contacts/no-contactar      a quiénes no se escribe más, con su motivo
#   GET y POST /api/recopiladores/mail-contacts/ronda       la lista de una ronda posterior, con quienes no respondieron
#   POST /api/recopiladores/mail-template/fecha-campo        una fecha del texto que se deja aunque pase del cierre
#   GET  /api/recopiladores/mail-campaign/momento           respuestas por día al último envío, junto al siguiente
#   POST /api/recopiladores/mail-contacts/kobo-anonimo       el formulario de Kobo acepta respuestas sin iniciar sesión
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_mail_ruta <- function(pr) {
  pr |>
    plumber::pr_get("/api/recopiladores/mail-sync/ruta", wrap_endpoint(function(req, res, campaign_id = NULL, ...) {
      collection_mail_ruta_estado(session_header(req), campaign_id = campaign_id)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-sync/remitente", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_ruta_remitente_put(session_header(req), from_name = body$from_name, reply_to = body$reply_to,
                                         empresa = body$empresa, direccion = body$direccion, ciudad = body$ciudad,
                                         pais = body$pais)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sync/audiences", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_ruta_audiencia_crear(session_header(req), nombre = body$nombre, from_name = body$from_name,
                                           reply_to = body$reply_to, empresa = body$empresa,
                                           direccion = body$direccion, ciudad = body$ciudad, pais = body$pais)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-sync/audience/cambios", wrap_endpoint(function(req, res, campaign_id = NULL,
                                                                                           list_id = NULL, ...) {
      collection_mail_audiencia_cambios(session_header(req), campaign_id = campaign_id, list_id = list_id)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-sync/audience/publico", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_publico_elegido_put(session_header(req), campaign_id = body$campaign_id, decisiones = body$decisiones)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-sync/audience/rechazos", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_rechazos_put(session_header(req), campaign_id = body$campaign_id, incluir = body$incluir)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-sync/destinatarios", wrap_endpoint(function(req, res, campaign_id = NULL, send_id = NULL,
                                                                                        list_id = NULL, ...) {
      collection_mail_destinatarios(session_header(req), campaign_id = campaign_id, send_id = send_id, list_id = list_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sync/destinatarios/corregir", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_destinatarios_corregir(session_header(req), body$campaign_id, body$send_id, body$list_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sync/destinatarios/deshacer", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_destinatarios_deshacer(session_header(req), body$campaign_id, body$send_id, body$list_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sync/ingresos", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_ingresos_invitar(session_header(req), body$campaign_id, body$list_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-sync/borrador/eliminar", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_borrador_eliminar(session_header(req), body$campaign_id, body$send_id, body$mailchimp_campaign_id,
                                        programado = isTRUE(body$programado))
    })) |>
    plumber::pr_post("/api/recopiladores/mail-template/fecha-campo", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_fecha_campo_dejar(session_header(req), campaign_id = body$campaign_id, fecha = body$fecha)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-contacts/cuenta", wrap_endpoint(function(req, res, campaign_id = NULL, ...) {
      collection_mail_cuenta(session_header(req), campaign_id = campaign_id)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-contacts/persona", wrap_endpoint(function(req, res, campaign_id = NULL, fila = NULL, ...) {
      collection_mail_persona(session_header(req), campaign_id = campaign_id, fila = fila)
    })) |>
    plumber::pr_handle("PUT", "/api/recopiladores/mail-contacts/no-contactar", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_no_contactar_put(session_header(req), campaign_id = body$campaign_id, correos = body$correos, motivo = body$motivo)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-contacts/ronda", wrap_endpoint(function(req, res, campaign_id = NULL, ...) {
      collection_mail_ronda_oferta(session_header(req), campaign_id = campaign_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-contacts/ronda", wrap_endpoint(function(req, res, ...) {
      collection_mail_ronda_usar(session_header(req), campaign_id = .collection_parse_body(req)$campaign_id)
    })) |>
    plumber::pr_get("/api/recopiladores/mail-campaign/momento", wrap_endpoint(function(req, res, campaign_id = NULL, ...) {
      collection_mail_momento(session_header(req), campaign_id = campaign_id)
    })) |>
    plumber::pr_post("/api/recopiladores/mail-contacts/kobo-anonimo", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_kobo_permitir_anonimo(session_header(req), formulario = body$formulario, perfil = body$perfil,
                                            variable = body$variable)
    }))
}
