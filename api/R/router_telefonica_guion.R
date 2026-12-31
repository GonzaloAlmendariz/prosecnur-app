# router_telefonica_guion.R — Material de campo › Telefónica › Material › Guion de llamada. La lógica vive en
# collection_telefonica_guion.R.
#
#   GET /api/recopiladores/campaigns/telefonica/guion?id=   el guion (el de partida si no hay uno guardado)
#   PUT /api/recopiladores/campaigns/telefonica/guion       {id, expected_revision, pasos?, objeciones?, restaurar?, estudio?}
#
# Fuera del modo público: plumber_app.R lo monta solo en la app local.

mount_telefonica_guion <- function(pr) {
  B <- "/api/recopiladores/campaigns/telefonica/guion"
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, id = NULL, ...) {
      collection_telefonica_guion_get(session_header(req), id)
    })) |>
    plumber::pr_handle("PUT", B, wrap_endpoint(function(req, res, ...) {
      b <- .collection_parse_body(req)
      collection_telefonica_guion_put(session_header(req), campaign_id = b[["id"]], expected_revision = b[["expected_revision"]],
                                      pasos = b[["pasos"]], objeciones = b[["objeciones"]], restaurar = b[["restaurar"]],
                                      estudio = b[["estudio"]])
    }))
}
