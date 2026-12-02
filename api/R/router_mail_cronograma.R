# router_mail_cronograma.R — Material de campo › Correo › Entrega › Cronograma del estudio (ADR 0155 §5).
# La lógica vive en collection_mail_cronograma.R; el cronograma se calcula y no escribe estado.
#
#   GET  /api/recopiladores/correo/cronograma         el modelo: semanas, días, fases por campaña, avisos
#   POST /api/recopiladores/correo/cronograma/excel   el Excel en el formato de Pulso (entregable registrado)
#   PUT  /api/recopiladores/correo/cronograma/calendario   {expected_revision, eventos}: calendario académico
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_mail_cronograma <- function(pr) {
  B <- "/api/recopiladores/correo/cronograma"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, ...) {
      collection_mail_cronograma_get(session_header(req))
    })) |>
    plumber::pr_post(paste0(B, "/excel"), wrap_endpoint(function(req, res, ...) {
      collection_mail_cronograma_xlsx(session_header(req))
    })) |>
    plumber::pr_put(paste0(B, "/calendario"), wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_mail_calendario_put(session_header(req), body$expected_revision, body$eventos %||% list())
    }))
}
