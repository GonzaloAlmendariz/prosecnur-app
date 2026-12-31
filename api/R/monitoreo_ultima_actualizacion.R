# Resultado del último "Actualizar", fuente por fuente.
#
# Cuando ninguna fuente se pudo leer, el corte anterior queda intacto: sus datos,
# su fecha, su tablero y sus documentos. Antes se escribía un corte con los
# mismos datos y la fecha del intento, y el avance del 16 de noviembre figuraba
# como del 23 de diciembre. El intento se anota aparte, en
# `snapshot$ultima_actualizacion`, y es lo que la barra de Monitoreo muestra.

#' TRUE si el resultado del trabajo no trae ninguna fuente leída.
#' @keywords internal
.monitoreo_sync_nada_leido <- function(result) {
  !length(.monitoreo_sync_successful_source_ids(result$sync_summary %||% list(), result$data)) &&
    length(result$errors %||% list()) > 0L
}

#' Una fila por fuente pedida: qué trajo o por qué no se leyó.
#'
#' @param previas fuentes de la sesión antes de aplicar el resultado; de ellas
#'   sale la última lectura de una fuente que ahora falló.
monitoreo_ultima_actualizacion <- function(result, previas = list()) {
  previas <- monitoreo_normalize_sources(previas %||% list())
  de_id <- function(id) {
    hit <- Filter(function(src) identical(.monitoreo_scalar(src$id, ""), id), previas)
    if (length(hit)) hit[[1]] else list()
  }
  rotulo <- function(item, id) {
    src <- de_id(id)
    for (x in list(item$source_label, src$label, src$survey_title, id)) {
      if (nzchar(.monitoreo_scalar(x, ""))) return(.monitoreo_scalar(x, ""))
    }
    "Fuente"
  }
  leidas <- lapply(unname(result$sync_summary %||% list()), function(item) {
    id <- .monitoreo_scalar(item$source_id, "")
    list(id = id, nombre = rotulo(item, id), leida = TRUE, registros = as.integer(item$rows %||% 0L),
         modo = .monitoreo_scalar(item$mode, "full"), ultima_lectura = .monitoreo_scalar(result$synced_at, ""))
  })
  fallidas <- lapply(unname(result$errors %||% list()), function(item) {
    id <- .monitoreo_scalar(item$source_id, "")
    list(id = id, nombre = rotulo(item, id), leida = FALSE, motivo = .monitoreo_scalar(item$message, ""),
         ultima_lectura = .monitoreo_scalar(de_id(id)$last_sync_at, ""))
  })
  list(en = .monitoreo_scalar(result$synced_at, .monitoreo_now_iso()),
       leyo = length(leidas) > 0L, fuentes = c(fallidas, leidas))
}

#' Anota un intento sin lecturas sobre el corte vigente, sin tocarlo.
#'
#' No cambia `synced_at`, los datos, la configuración ni el tablero, de modo que
#' las claves de los tableros guardados siguen valiendo.
#' @keywords internal
monitoreo_sync_sin_lectura <- function(sid, result, sync_mode = "full") {
  s <- session_get(sid)
  snapshot <- s$monitoreo_snapshot %||% list()
  snapshot$ultima_actualizacion <- monitoreo_ultima_actualizacion(result, s$monitoreo_sources)
  session_set(sid, "monitoreo_snapshot", snapshot)
  tryCatch(.monitoreo_mark_project_dirty_if_open(sid), error = function(e) NULL)
  list(
    ok = FALSE,
    sin_lectura = TRUE,
    synced_at = .monitoreo_scalar(snapshot$synced_at, ""),
    n_rows = as.integer(if (is.data.frame(snapshot$data)) nrow(snapshot$data) else 0L),
    n_sources = 0L,
    dashboard = NULL,
    dashboard_deferred = TRUE,
    sync_mode = sync_mode,
    errors = result$errors,
    sync_summary = list(),
    ultima_actualizacion = snapshot$ultima_actualizacion
  )
}
