# =============================================================================
# router_graficos_informe.R: datos del informe (G8, G12 y G13)
# =============================================================================
#
# GET  /api/graficos/datos-informe  lo declarado y las variables candidatas a públicos y ediciones.
# POST /api/graficos/datos-informe  guarda `cfg$informe` (marca el proyecto como modificado).
#
# El autosave del editor no trae este campo y no lo borra (`.graficos_conservar_campos_backend`). La lógica vive en
# graficos_informe_datos.R.

mount_graficos_informe <- function(pr) {
  pr |>
    plumber::pr_get("/api/graficos/datos-informe", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      cfg <- .graficos_config_get(sid)
      # Sin base cargada no hay variables que ofrecer: el diálogo muestra su vacío y lo guardado sigue legible.
      src <- tryCatch(.graficos_processing_sources(sid), error = function(e) list())
      list(ok = TRUE, informe = cfg$informe %||% NULL, variables = I(.informe_variables_candidatas(src)),
           preguntas = I(.informe_preguntas_candidatas(src)))
    })) |>
    plumber::pr_post("/api/graficos/datos-informe", wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      body_raw <- if (!is.null(req$bodyRaw)) rawToChar(req$bodyRaw) else (req$postBody %||% "")
      if (!nzchar(body_raw)) stop_api(400, "E_EMPTY_BODY", "Body vacío.")
      Encoding(body_raw) <- "UTF-8"
      parsed <- tryCatch(jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
                         error = function(e) stop_api(400, "E_BAD_JSON", conditionMessage(e)))
      informe <- .graficos_informe_normalizar(parsed$informe %||% parsed)
      .informe_validar_contra_fuentes(informe, .graficos_processing_sources(sid))
      cfg <- .graficos_config_get(sid)
      # Las mediciones anteriores tienen su propia pantalla y su propio guardado (router_graficos_mediciones.R).
      if (!is.null(cfg$informe$mediciones)) informe$mediciones <- cfg$informe$mediciones
      cfg$informe <- informe
      .graficos_config_set(sid, cfg)
      list(ok = TRUE, informe = informe, saved_at = format(Sys.time(), "%Y-%m-%dT%H:%M:%SZ", tz = "UTC"))
    }))
}
