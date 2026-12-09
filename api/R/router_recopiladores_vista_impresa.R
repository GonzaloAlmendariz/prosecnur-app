# Vista impresa de la campaña territorial: una cara del PDF de una pieza, en PNG
# (collection_territorial_vista_impresa.R). Router delgado.

mount_recopiladores_vista_impresa <- function(pr) {
  pr |>
    plumber::pr_post("/api/recopiladores/campaigns/territorial/vista-impresa", wrap_endpoint(function(req, res, ...) {
      body <- .collection_parse_body(req)
      collection_territorial_vista_impresa(session_header(req), campaign_id = body[["id"]], pieza = body[["pieza"]],
                                           unidad = body[["unidad"]], cara = body[["cara"]],
                                           dim_columnas = body[["dim_columnas"]])
    }))
}
