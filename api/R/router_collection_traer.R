# router_collection_traer.R — Material de campo › Traer de otro estudio (ADR 0167). La lógica vive en collection_traer.R.
#
#   POST /api/recopiladores/traer/peek      {path?}             lo que ofrece otro .pulso; sin path, otra campaña de este estudio
#   POST /api/recopiladores/traer           {path?, piezas}     copia; piezas = [{id, destino}]
#   POST /api/recopiladores/traer/deshacer  {token}             vuelve a como estaba antes de esa copia
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_collection_traer <- function(pr) {
  B <- "/api/recopiladores/traer"
  pr |>
    plumber::pr_post(paste0(B, "/peek"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_traer_peek(session_header(req), path = b[["path"]])
    })) |>
    plumber::pr_post(B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_traer(session_header(req), path = b[["path"]], piezas = b[["piezas"]])
    })) |>
    plumber::pr_post(paste0(B, "/deshacer"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_traer_deshacer(session_header(req), token = b[["token"]])
    }))
}
