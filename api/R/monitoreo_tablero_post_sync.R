# Tablero de Acreditación y telefónico armado UNA vez por sincronización, fuera
# de la petición.
#
# Medido el 2026-12-01 en la Encuesta de medios institucionales PUCP 2026
# (56.297 filas): tras "Actualizar", el sync dejaba el snapshot sin tablero
# (`monitoreo_sync_apply_deferred`, "dashboard lazy") y cada scope que la
# interfaz pedía lo reconstruía dentro de `GET /api/monitoreo/state`:
# `advance_summary` 132 s, `source` 59 s y `queries_summary` 39 s, en serie y en
# el único hilo de R. Durante esos cuatro minutos el backend no atendía nada
# más, ni el guardado del proyecto.
#
# Ahora el on_complete del sync lanza el job `monitoreo.tablero`: un worker
# `callr` recibe una copia de la sesión ya sincronizada, arma cada scope de la
# familia con el mismo `.monitoreo_state_payload` que usa el GET y devuelve el
# cache de reportes por scope (`acreditacion_report_cache`). Su on_complete lo
# fusiona en la sesión viva y el primer GET de cada scope lo lee de ahí
# (`dashboard=project`) sin reconstruir. Las claves del cache llevan el hash de
# los datos y de la configuración: si algo cambió mientras el worker corría, sus
# entradas no validan y ese scope se arma como antes, en el GET.
#
# El front espera este job antes de releer el estado (`tablero_job_id` en el
# resultado del sync; `ejecutarActualizacion.ts`).

.MONITOREO_TABLERO_KIND <- "monitoreo.tablero"

#' Scopes del tablero que se arman tras el sync, según la familia del estudio.
#'
#' Los mismos que prepara el warm start (`.project_warmup_monitoreo_compact_scopes`):
#' fuera de acreditación y telefónico devuelve vacío y no se lanza nada.
#' @keywords internal
.monitoreo_tablero_scopes <- function(sid) {
  s <- session_get(sid)
  snapshot <- s$monitoreo_snapshot
  if (!is.list(snapshot) || !is.data.frame(snapshot$data) || !nrow(snapshot$data)) return(character(0))
  cfg <- s$monitoreo_config %||% snapshot$config %||% list()
  family <- .monitoreo_scalar(cfg$monitoreo_profile$family, "")
  if (!family %in% .monitoreo_acr_cache_families) return(character(0))
  .project_warmup_monitoreo_compact_scopes(
    family,
    .monitoreo_estudio_usa_telefono(s$monitoreo_config, s$monitoreo_sources)
  )
}

#' Arma los scopes en la sesión `sid` y devuelve el cache de reportes resultante.
#'
#' Corre dentro del worker, sobre la copia de la sesión. Cada scope pasa por el
#' mismo camino que el GET, así que guarda su entrada en
#' `snapshot$acreditacion_report_cache` igual que si lo hubiera pedido la
#' interfaz.
#' @keywords internal
.monitoreo_tablero_precalcular <- function(sid, scopes, report = NULL) {
  tiempos <- list()
  for (idx in seq_along(scopes)) {
    scope <- scopes[[idx]]
    if (is.function(report)) {
      report(
        phase = "tablero",
        percent = 97 + round(2 * (idx - 1) / max(length(scopes), 1L)),
        message = .project_warmup_monitoreo_scope_message(scope, "acreditacion")
      )
    }
    inicio <- Sys.time()
    .monitoreo_state_payload(sid, include_reports = TRUE, report_scope = scope)
    tiempos[[scope]] <- .monitoreo_timing_ms(inicio)
  }
  list(
    acreditacion_report_cache = session_get(sid)$monitoreo_snapshot$acreditacion_report_cache %||% NULL,
    tiempos_ms = tiempos
  )
}

#' Entry del worker: hidrata la copia de la sesión y arma el tablero.
#' @keywords internal
monitoreo_tablero_job <- function(session_path, scopes, progress_path = NULL) {
  s <- readRDS(session_path)
  sid <- as.character(s$id %||% "")
  if (!nzchar(sid)) stop("Sesión inválida para armar el tablero de Monitoreo.", call. = FALSE)
  .session_env[[sid]] <- s
  report <- if (!is.null(progress_path)) job_progress_writer(progress_path) else NULL
  resultado <- .monitoreo_tablero_precalcular(sid, scopes, report = report)
  c(list(ok = TRUE, scopes = as.list(scopes)), resultado)
}
attr(monitoreo_tablero_job, "prosecnur_job_function_name") <- "monitoreo_tablero_job"

#' Fusiona en la sesión viva el cache que armó el worker.
#'
#' Escribe directo en `.session_env`, como el warm start: el cache es derivado y
#' no debe marcar el proyecto como editado. Devuelve un resultado público sin el
#' cache, que pesa cientos de MB en un estudio grande.
#' @keywords internal
monitoreo_tablero_aplicar <- function(sid, result) {
  cache <- if (is.list(result)) result$acreditacion_report_cache else NULL
  if (is.list(cache)) {
    s <- session_get(sid)
    s$monitoreo_snapshot <- .monitoreo_acr_cache_merge(s$monitoreo_snapshot %||% list(), cache)
    .session_env[[sid]] <- s
  }
  list(
    ok = TRUE,
    scopes = if (is.list(result)) result$scopes %||% list() else list(),
    tiempos_ms = if (is.list(result)) result$tiempos_ms %||% list() else list()
  )
}

#' Lanza el job del tablero tras un sync que cambió los datos.
#'
#' Un tablero en curso de un sync anterior se cancela: armaría el corte viejo y
#' sus entradas no servirían. Devuelve el `job_id`, o `NULL` cuando la familia no
#' lo usa o no hay datos; en ese caso el GET arma el scope como antes.
#' @keywords internal
monitoreo_tablero_lanzar <- function(sid) {
  scopes <- .monitoreo_tablero_scopes(sid)
  if (!length(scopes)) return(NULL)
  for (id in ls(.jobs)) {
    j <- .jobs[[id]]
    if (identical(j$sid, sid) && identical(j$kind, .MONITOREO_TABLERO_KIND) && identical(j$status, "running")) {
      job_cancel(id)
    }
  }
  s <- session_get(sid)
  # Los tableros por scope de la sesión ya no valen (el sync los invalidó) y no
  # tienen por qué viajar al worker.
  for (campo in grep("^monitoreo_dashboard_(light_)?cache", names(s), value = TRUE)) s[[campo]] <- NULL
  session_path <- job_save_rds(sid, "monitoreo_tablero_session", s)
  job_submit(
    sid = sid,
    kind = .MONITOREO_TABLERO_KIND,
    func = monitoreo_tablero_job,
    args = list(session_path = session_path, scopes = scopes),
    on_complete = function(j) monitoreo_tablero_aplicar(j$sid, j$result_data),
    on_cleanup = function(j) job_unlink_inputs(session_path),
    retener_resultado = FALSE
  )
}
