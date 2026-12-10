# Material de campo › Campañas: el plan del estudio por público (collection_campaigns_conjunto.R). Router delgado.

mount_recopiladores_conjunto <- function(pr) {
  pr |>
    plumber::pr_get("/api/recopiladores/campaigns/conjunto", wrap_endpoint(function(req, res, ...) {
      collection_campaigns_conjunto(session_header(req))
    }))
}
