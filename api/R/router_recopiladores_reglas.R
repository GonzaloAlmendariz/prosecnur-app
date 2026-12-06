# router_recopiladores_reglas.R — Material de campo › Correo › Origen › Reglas
#
#   GET  /api/recopiladores/mail-reglas?campaign_id=   "Siempre reciben" y "Grupo de control" de una campaña
#   PUT  /api/recopiladores/mail-reglas                switches, códigos o correos y porcentaje
#   POST /api/recopiladores/mail-reglas/sortear        grupo de control con semilla
#
# Motor: collection_mail_reglas.R. Ninguna ruta envía ni toca Mailchimp: el
# grupo se marca al cargar la audiencia y cada borrador lo excluye.

mount_recopiladores_reglas <- function(pr) {
  B <- "/api/recopiladores/mail-reglas"
  body_of <- function(req) .collection_parse_body(req)
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, campaign_id = NULL, ...) {
      collection_mail_reglas_estado(session_header(req), campaign_id = campaign_id)
    })) |>
    plumber::pr_handle("PUT", B, wrap_endpoint(function(req, res, ...) {
      b <- body_of(req)
      # `[[` y no `$`: con `$`, un cuerpo que solo trae `siempre_activo` hacía que `b$siempre` lo tomara por
      # coincidencia parcial y la lista de "Siempre reciben" quedaba con el texto "TRUE".
      collection_mail_reglas_put(session_header(req), campaign_id = b[["campaign_id"]], siempre_activo = b[["siempre_activo"]],
                                 siempre = b[["siempre"]], control_activo = b[["control_activo"]], porcentaje = b[["porcentaje"]])
    })) |>
    plumber::pr_post(paste0(B, "/sortear"), wrap_endpoint(function(req, res, ...) {
      b <- body_of(req)
      collection_mail_reglas_sortear(session_header(req), campaign_id = b[["campaign_id"]], semilla = b[["semilla"]],
                                     rehacer = isTRUE(b[["rehacer"]]))
    }))
}
