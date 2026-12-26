# monitoreo_territorial_quitar_conciliacion.R — Deshacer una conciliación de código de encuestador o de UMP declarada.
#
# El lote de conciliaciones (`POST /api/monitoreo/territorial/reconciliation/batch`) acepta `quitar = TRUE` en un cambio:
# retira la entrada en vez de guardarla, y el valor vuelve a lo que escribió el campo. Se reconoce por lo mismo que la
# guarda: la respuesta o, sin respuesta, el valor escrito.

#' Retira una conciliación. `kind`: "code" o "ump".
#' @return La misma forma que las funciones que aplican: list(tcfg, reconciliation, phase).
#' @keywords internal
.monitoreo_territorial_quitar_conciliacion <- function(tcfg, kind, payload) {
  if (!kind %in% c("code", "ump")) {
    stop_api(400, "E_TERRITORIAL_RECONCILIATION_BATCH_KIND", "Tipo de reconciliación no soportado en el lote.")
  }
  phase <- .monitoreo_territorial_phase(payload$phase %||% payload$fase %||% tcfg$active_route_phase, "pilot")
  campo <- if (identical(kind, "code")) "enumerator_code_reconciliation" else "ump_reconciliation"
  if (identical(kind, "code")) {
    formato <- .monitoreo_territorial_code_reconciliation_context(tcfg)$roster_format %||% "PXXX"
    actual <- .monitoreo_territorial_normalize_code_reconciliation(tcfg[[campo]] %||% list(), code_format = formato, active_phase = phase)
    escrito <- function(x) .monitoreo_territorial_clean_code(x$normalized_code %||% x$raw_code, formato)
  } else {
    actual <- .monitoreo_territorial_normalize_ump_reconciliation(tcfg[[campo]] %||% list(), active_phase = phase)
    escrito <- function(x) .monitoreo_territorial_raw_ump(x$raw_ump)
  }
  respuesta <- function(x) trimws(.monitoreo_scalar(x$response_id, ""))
  es <- vapply(actual[[phase]] %||% list(), function(x) {
    identical(respuesta(x), respuesta(payload)) && (nzchar(respuesta(payload)) || identical(escrito(x), escrito(payload)))
  }, logical(1))
  if (!any(es)) {
    stop_api(409, "E_TERRITORIAL_CONCILIACION_YA_QUITADA", "Esta conciliación ya no está guardada.")
  }
  quitada <- actual[[phase]][[which(es)[1]]]
  actual[[phase]] <- actual[[phase]][!es]
  tcfg[[campo]] <- actual
  list(tcfg = tcfg, reconciliation = quitada, phase = phase)
}
