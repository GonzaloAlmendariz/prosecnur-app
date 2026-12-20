# Analítica › Categorías: unir opciones y "Otras respuestas" (ítem I3 del revamp
# del Dashboard). La lógica vive en analitica_uniones_opciones.R; la declaración
# se guarda con la configuración de Analítica (POST /api/analitica/config).

mount_analitica_uniones <- function(pr) {
  pr |>
    plumber::pr_post("/api/analitica/uniones/vista", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body <- .analitica_json_body(req)
      if (!is.list(body)) body <- list()
      c(list(ok = TRUE), .uniones_opciones_vista(sid, body$lista, body$declaracion))
    }))
}
