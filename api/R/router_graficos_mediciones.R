# =============================================================================
# router_graficos_mediciones.R: mediciones anteriores del informe (ADR 0171)
# =============================================================================
#
# GET  /api/graficos/mediciones             lo guardado, con el resultado actual de cada público y las preguntas elegibles
# POST /api/graficos/mediciones             {mediciones}: guarda y responde lo mismo que el GET
# POST /api/graficos/mediciones/leer        {origen, path | file_id | base}: lee otra base en un trabajo; da `lectura`
# POST /api/graficos/mediciones/emparejar   {lectura, eleccion}: preguntas, opciones y públicos propuestos. No guarda.
# POST /api/graficos/mediciones/agregar     {lectura, eleccion, rotulo, medicion?}: guarda los resultados de esa base
#
# El cálculo vive en graficos_mediciones.R y la lectura en graficos_mediciones_leer.R.

#' Guarda las mediciones en los datos del informe, ya validadas
#' @keywords internal
.med_guardar <- function(sid, mediciones) {
  session_get(sid); cfg <- .graficos_config_get(sid); informe <- cfg$informe %||% list()
  informe$mediciones <- .med_normalizar(mediciones)
  cfg$informe <- if (length(informe)) informe else NULL
  .graficos_config_set(sid, cfg)
  informe
}

mount_graficos_mediciones <- function(pr) {
  B <- "/api/graficos/mediciones"
  cuerpo <- function(req) {
    raw <- if (!is.null(req$bodyRaw)) rawToChar(req$bodyRaw) else (req$postBody %||% "")
    if (!nzchar(raw)) stop_api(400, "E_EMPTY_BODY", "Body vacío.")
    Encoding(raw) <- "UTF-8"
    tryCatch(jsonlite::fromJSON(raw, simplifyVector = FALSE), error = function(e) stop_api(400, "E_BAD_JSON", conditionMessage(e)))
  }
  informe_de <- function(sid) { session_get(sid); .graficos_config_get(sid)$informe %||% list() }
  vista <- function(sid, informe) c(list(ok = TRUE), .med_vista(informe, .graficos_processing_sources(sid)))
  pr |>
    plumber::pr_get(B, wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req)
      vista(sid, informe_de(sid))
    })) |>
    plumber::pr_post(B, wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req); b <- cuerpo(req)
      if (!"mediciones" %in% names(b)) stop_api(400, "E_MEDICIONES_INVALIDAS", "Falta `mediciones`.")
      vista(sid, .med_guardar(sid, b[["mediciones"]]))
    })) |>
    plumber::pr_post(paste0(B, "/leer"), wrap_endpoint(function(req, res, ...) {
      b <- cuerpo(req)
      .med_leer(session_header(req), b[["origen"]], path = b[["path"]], file_id = b[["file_id"]], base = b[["base"]])
    })) |>
    plumber::pr_post(paste0(B, "/emparejar"), wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req); b <- cuerpo(req)
      c(list(ok = TRUE), .med_emparejar(.med_lectura(sid, b[["lectura"]]), informe_de(sid), .graficos_processing_sources(sid), b[["eleccion"]] %||% list()))
    })) |>
    plumber::pr_post(paste0(B, "/agregar"), wrap_endpoint(function(req, res, ...) {
      sid <- session_header(req); b <- cuerpo(req); informe <- informe_de(sid); med <- informe$mediciones
      id <- .informe_chr1(b[["medicion"]]); previas <- med$anteriores
      if (!nzchar(id)) id <- paste0("m-", substr(uuid::UUIDgenerate(), 1, 8))
      nueva <- .med_desde_lectura(.med_lectura(sid, b[["lectura"]]), informe, .graficos_processing_sources(sid),
                                  b[["eleccion"]] %||% list(), id, .informe_chr1(b[["rotulo"]]))
      # Al leer otra vez una medición, lo que esa base no trae (una pregunta escrita a mano) se conserva.
      for (a in Filter(function(a) identical(a$id, id), previas)) nueva <- .med_unir(a, nueva)
      med$anteriores <- c(Filter(function(a) !identical(a$id, id), previas), list(nueva))
      vista(sid, .med_guardar(sid, med))
    }))
}
