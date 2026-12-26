# router_telefonica_cierre.R — Material de campo › Telefónica › Cierre. La lógica vive en collection_telefonica_cierre.R.
#
#   POST /api/recopiladores/campaigns/telefonica/cierre   {id}: el Excel con llave, status y fecha (entregable)
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_telefonica_cierre <- function(pr) {
  pr |>
    plumber::pr_post("/api/recopiladores/campaigns/telefonica/cierre", wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_cierre(session_header(req), b[["id"]])
    }))
}
