# router_mail_revision_cliente.R — Material de campo › Correo › Revisión (ADR 0155 §5): la lista de prueba y la
# aprobación del cliente.
# La lógica vive en collection_mail_aprobacion.R y collection_mail_prueba.R; el router valida la entrada y serializa.
#
#   GET    /api/recopiladores/correo/aprobacion?campaign_id=          historial, estado y cambios después de aprobar
#   POST   /api/recopiladores/correo/aprobacion   {campaign_id, tipo, fecha, detalle}: anota un hito
#   DELETE /api/recopiladores/correo/aprobacion?campaign_id=&id=      quita un hito anotado por error
#   GET    /api/recopiladores/correo/prueba?campaign_id=              lista de prueba del equipo y lo de la campaña
#   PUT    /api/recopiladores/correo/prueba/lista   {campaign_id, personas}: reemplaza la lista del equipo
#   PUT    /api/recopiladores/correo/prueba/incluir {campaign_id, excluidos}: quiénes no reciben en esta campaña
#   POST   /api/recopiladores/correo/prueba/preparar {campaign_id, send_id, list_id, from_name, reply_to}
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_mail_revision_cliente <- function(pr) {
  B <- "/api/recopiladores/correo/aprobacion"
  P <- "/api/recopiladores/correo/prueba"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, ...) {
      collection_mail_aprobacion_get(session_header(req), req$argsQuery$campaign_id)
    })) |>
    plumber::pr_post(B, wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_aprobacion_agregar(session_header(req), body$campaign_id, body$tipo, body$fecha, body$detalle)
    })) |>
    plumber::pr_delete(B, wrap_endpoint(function(req, res, ...) {
      collection_mail_aprobacion_quitar(session_header(req), req$argsQuery$campaign_id, req$argsQuery$id)
    })) |>
    plumber::pr_get(P, wrap_endpoint(function(req, res, ...) {
      collection_mail_prueba_get(session_header(req), req$argsQuery$campaign_id)
    })) |>
    plumber::pr_put(paste0(P, "/lista"), wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_prueba_lista_put(session_header(req), body$campaign_id, body$personas %||% list())
    })) |>
    plumber::pr_put(paste0(P, "/incluir"), wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_prueba_incluir(session_header(req), body$campaign_id, body$excluidos %||% list())
    })) |>
    plumber::pr_post(paste0(P, "/preparar"), wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_prueba_preparar(session_header(req), body$campaign_id, body$send_id, body$list_id,
                                      body$from_name, body$reply_to)
    }))
}
