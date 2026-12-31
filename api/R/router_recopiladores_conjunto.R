# Material de campo › Campañas: el plan del estudio por público (collection_campaigns_conjunto.R) y las piezas de cada
# campaña (collection_campaigns_preparacion.R). Router delgado.

mount_recopiladores_conjunto <- function(pr) {
  pr |>
    plumber::pr_get("/api/recopiladores/campaigns/preparacion", wrap_endpoint(function(req, res, ...) {
      collection_campaigns_preparacion(session_header(req))
    })) |>
    plumber::pr_get("/api/recopiladores/campaigns/conjunto", wrap_endpoint(function(req, res, ...) {
      collection_campaigns_conjunto(session_header(req))
    })) |>
    plumber::pr_post("/api/recopiladores/campaigns/conjunto/conciliar", wrap_endpoint(function(req, res, ...) {
      body <- .monitoreo_parse_body(req)
      collection_campaigns_conciliar(session_header(req), body$asignaciones)
    }))
}
