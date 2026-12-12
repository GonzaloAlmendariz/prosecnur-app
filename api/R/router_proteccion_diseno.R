# Endpoints de la protección del diseño (ADR 0162). Router delgado: la lógica
# vive en proteccion_diseno.R.
#
#   GET  /api/project/proteccion-diseno              estado
#   POST /api/project/proteccion-diseno/activar      {clave}
#   POST /api/project/proteccion-diseno/desbloquear  {clave}
#   POST /api/project/proteccion-diseno/bloquear
#   POST /api/project/proteccion-diseno/quitar       {clave}

.proteccion_diseno_body <- function(req) {
  raw <- if (!is.null(req$bodyRaw) && length(req$bodyRaw) > 0L) rawToChar(req$bodyRaw) else req$postBody %||% ""
  if (!nzchar(trimws(raw))) return(list())
  tryCatch(
    jsonlite::fromJSON(raw, simplifyVector = FALSE),
    error = function(e) stop_api(400, "E_BAD_JSON", "Body JSON inválido.")
  )
}

mount_proteccion_diseno <- function(pr) {
  pr |>
    plumber::pr_get("/api/project/proteccion-diseno", wrap_endpoint(function(req, res) {
      proteccion_diseno_estado(session_header(req))
    })) |>
    plumber::pr_post("/api/project/proteccion-diseno/activar", wrap_endpoint(function(req, res) {
      proteccion_diseno_activar(session_header(req), .proteccion_diseno_body(req)$clave)
    })) |>
    plumber::pr_post("/api/project/proteccion-diseno/desbloquear", wrap_endpoint(function(req, res) {
      proteccion_diseno_desbloquear(session_header(req), .proteccion_diseno_body(req)$clave)
    })) |>
    plumber::pr_post("/api/project/proteccion-diseno/bloquear", wrap_endpoint(function(req, res) {
      proteccion_diseno_bloquear(session_header(req))
    })) |>
    plumber::pr_post("/api/project/proteccion-diseno/quitar", wrap_endpoint(function(req, res) {
      proteccion_diseno_quitar(session_header(req), .proteccion_diseno_body(req)$clave)
    }))
}
