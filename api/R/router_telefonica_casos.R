# router_telefonica_casos.R — Material de campo › Telefónica › Comprobaciones de los casos y reparto de la hoja. La
# lógica vive en collection_telefonica_casos.R.
#
#   GET  /api/recopiladores/campaigns/telefonica/casos-revision?id=      teléfonos, respondieron y reparto de la hoja
#   POST /api/recopiladores/campaigns/telefonica/hoja-conservar          {id, huella} o huella vacía para volver a avisar
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_telefonica_casos <- function(pr) {
  B <- "/api/recopiladores/campaigns/telefonica"
  pr |>
    plumber::pr_get(paste0(B, "/casos-revision"), wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_telefonica_casos_revision(session_header(req), id)
    })) |>
    plumber::pr_post(paste0(B, "/hoja-conservar"), wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_hoja_conservar(session_header(req), campaign_id = b[["id"]], huella = b[["huella"]])
    }))
}
