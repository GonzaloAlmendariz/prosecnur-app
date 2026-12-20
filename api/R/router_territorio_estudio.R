# =============================================================================
# Preguntas de lugar del estudio (territorio_estudio.R)
# =============================================================================
#
#   GET /api/territorio/estudio?base_datos=
#       Las preguntas de lugar de la base, con el ubigeo, el área y la propuesta por nombre de cada opción, y las
#       preguntas de una opción que parecen un lugar. Lectura pura.
#   PUT /api/territorio/estudio
#       `{base_datos, variable, nivel, ambitos: [{codigo, ubigeo, zona}]}` marca la pregunta en Procesamiento;
#       `nivel: "ninguno"` la desmarca; `{base_datos, variable, restablecer: true}` vuelve a lo que dice el formulario.
#       Marca el proyecto con cambios sin guardar.

.territorio_parse_body <- function(req) {
  body_raw <- req$postBody %||% (if (!is.null(req$bodyRaw)) rawToChar(req$bodyRaw) else "{}")
  if (!nzchar(trimws(body_raw))) return(list())
  out <- tryCatch(jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
                  error = function(e) stop_api(400, "E_BAD_REQUEST", "El cuerpo de la petición no es JSON válido."))
  if (!is.list(out) || (length(out) && is.null(names(out)))) stop_api(400, "E_BAD_REQUEST", "El cuerpo de la petición debe ser un objeto JSON.")
  ajenas <- setdiff(names(out), c("base_datos", "variable", "nivel", "ambitos", "restablecer"))
  if (length(ajenas)) stop_api(400, "E_BAD_REQUEST", sprintf("El pedido trae un campo que esta ruta no reconoce: '%s'.", ajenas[[1]]),
                               details = list(campo = ajenas[[1]]))
  out
}

mount_territorio_estudio <- function(pr) {
  pr |>
    plumber::pr_get("/api/territorio/estudio",
      wrap_endpoint(function(req, res, base_datos = "") {
        c(list(ok = TRUE), territorio_estudio_resumen(session_header(req), base_datos))
      })) |>
    plumber::pr_put("/api/territorio/estudio",
      wrap_endpoint(function(req, res) {
        c(list(ok = TRUE), territorio_estudio_declarar(session_header(req), .territorio_parse_body(req)))
      }))
}
