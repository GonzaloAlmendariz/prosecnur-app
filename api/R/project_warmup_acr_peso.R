# Patch del warm start de Monitoreo acreditación/telefónico, sin duplicados.
#
# Cuando un reporte se construye o se recupera del cache persistente, el router
# lo deja también en `monitoreo_dashboard_cache_<scope>` de la sesión. En el
# worker los dos son el MISMO objeto, pero el patch se serializa para volver al
# backend y ahí se escribe dos veces: 388 MB de más por scope en un proyecto de
# 45 mil casos (test-monitoreo-acreditacion-cache-peso.R).
#
# El cache persistente es el que manda —es el que viaja en el `.pulso`—, así que
# se omite la copia de sesión. La primera lectura del scope lo encuentra en el
# cache (router_monitoreo.R, `dashboard_source = "project"`) sin reconstruir y
# vuelve a llenar el campo de sesión por referencia.

#'
#' `inicio` es lo que la sesión del worker ya traía al empezar
#' (`.project_warmup_acr_inicio`): lo que el backend ya tiene no vuelve. Con DCI
#' (2026-12-15) el patch pesaba 263 MB serializado y traía de vuelta los cuatro
#' cortes que el `.pulso` ya había dejado en la sesión; la fusión los omitía
#' porque sus claves ya existían.
#' @keywords internal
.project_warmup_acr_session_patch <- function(sid, scopes = character(0), inicio = NULL) {
  acr_cache <- session_get(sid)$monitoreo_snapshot$acreditacion_report_cache %||% NULL
  monitoreo <- .project_warmup_acr_sin_duplicar(.project_warmup_monitoreo_cache_patch(sid, scopes), acr_cache)
  if (is.list(inicio)) {
    acr_cache <- .project_warmup_acr_solo_nuevas(acr_cache, inicio$entradas)
    if (nzchar(inicio$light_token %||% "") && identical(monitoreo$monitoreo_dashboard_light_cache_token, inicio$light_token)) {
      monitoreo$monitoreo_dashboard_light_cache <- NULL
      monitoreo$monitoreo_dashboard_light_cache_token <- NULL
    }
  }
  list(
    monitoreo = monitoreo,
    # Los caches de sesión mueren al cerrar; este viaja en el `.pulso` y es
    # el que evita recalcular los cuatro scopes en la próxima apertura.
    monitoreo_acreditacion = list(acreditacion_report_cache = acr_cache)
  )
}

#' Huella de lo que la sesión trae al empezar el warm start.
#' @keywords internal
.project_warmup_acr_inicio <- function(sid) {
  s <- session_get(sid)
  entries <- (s$monitoreo_snapshot %||% list())$acreditacion_report_cache$entries
  list(
    entradas = if (is.list(entries) && length(entries)) .project_warmup_acr_huella_entradas(entries) else character(0),
    light_token = .monitoreo_scalar(s$monitoreo_dashboard_light_cache_token %||% "", "")
  )
}

.project_warmup_acr_huella_entradas <- function(entries) {
  vapply(entries, function(entry) {
    if (!is.list(entry)) return("")
    paste(.monitoreo_scalar(entry$stored_at, ""), is.list(entry$cliente), sep = "|")
  }, character(1))
}

#' El cache con sólo las entradas nuevas o cambiadas desde `huellas`.
#' @keywords internal
.project_warmup_acr_solo_nuevas <- function(acr_cache, huellas) {
  if (!is.list(acr_cache) || !is.list(acr_cache$entries) || !length(huellas)) return(acr_cache)
  actuales <- .project_warmup_acr_huella_entradas(acr_cache$entries)
  previas <- huellas[names(actuales)]
  nuevas <- is.na(previas) | previas != actuales
  acr_cache$entries <- acr_cache$entries[nuevas]
  # Una entrada que ya estaba y sólo ganó su transporte vuelve sin el tablero:
  # la fusión le copia `cliente` a la de la sesión (263 MB menos con DCI).
  solo_cliente <- names(acr_cache$entries)[!is.na(previas[nuevas]) &
    sub("\\|.*$", "", previas[nuevas]) == sub("\\|.*$", "", actuales[nuevas])]
  for (clave in solo_cliente) acr_cache$entries[[clave]]$dashboard <- NULL
  # Lo de una versión anterior del esquema ya está en la sesión; la fusión no lo lee.
  acr_cache$previas <- NULL
  acr_cache
}

#' Quita del patch de sesión los dashboards que ya viajan en el cache persistente
#'
#' Se omite el dashboard y también su token: un token sin su dashboard validaría
#' el dashboard viejo que la sesión destino tuviera en ese campo.
#' `identical()` compara primero la dirección, así que el caso normal (el mismo
#' objeto) no recorre el reporte.
#' @keywords internal
.project_warmup_acr_sin_duplicar <- function(patch, acr_cache) {
  entries <- if (is.list(acr_cache)) acr_cache$entries else NULL
  if (!is.list(patch) || !is.list(entries) || !length(entries)) return(patch)
  campos <- grep("^monitoreo_dashboard_cache_(?!token_)", names(patch), value = TRUE, perl = TRUE)
  for (campo in campos) {
    dashboard <- patch[[campo]]
    if (!is.list(dashboard)) next
    en_cache <- any(vapply(entries, function(entry) identical(entry$dashboard, dashboard), logical(1)))
    if (!en_cache) next
    patch[[campo]] <- NULL
    patch[[sub("^monitoreo_dashboard_cache_", "monitoreo_dashboard_cache_token_", campo)]] <- NULL
  }
  patch
}
