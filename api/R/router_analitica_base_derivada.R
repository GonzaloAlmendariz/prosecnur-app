# Base derivada de Analítica (D6 del ADR 0142): qué base lee Analítica, las mediciones o la base panel.
# La lógica vive en analitica_base_derivada.R.

mount_analitica_base_derivada <- function(pr) {
  pr |>
    plumber::pr_get("/api/analitica/base-derivada", wrap_endpoint(function(req, res) {
      sid <- session_header(req)
      list(ok = TRUE, base = .analitica_base_derivada(sid))
    })) |>
    plumber::pr_post("/api/analitica/base-derivada", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body <- .analitica_json_body(req)
      base <- if (is.list(body)) as.character(body$base %||% "")[1] else ""
      .analitica_base_derivada_set(sid, base)
      list(ok = TRUE, base = .analitica_base_derivada(sid))
    }))
}
