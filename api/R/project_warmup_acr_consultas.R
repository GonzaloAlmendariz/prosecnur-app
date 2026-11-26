# Consultas de acreditación en el warm start: solo si salen sin rearmar el cruce.
#
# El alcance `queries_summary` necesita la reconciliación por persona
# (`.monitoreo_acreditacion_internal_queries`). Dentro del warm start sale casi
# gratis cuando `advance_summary` se acaba de construir, porque deja el cruce en
# la memoria del proceso (monitoreo_reconciliacion_memo.R). Cuando el avance se
# lee del corte guardado, esa memoria está vacía y Consultas rearmaba el cruce
# entero antes de dejar entrar al proyecto.
#
# Medido el 2026-11-26 con Acreditación Institucional PUCP (54.663 filas): el
# warm start tardó 325.9 s, 292 s de ellos en rearmar el avance, y Consultas se
# quedó sin tiempo. Con el avance leído del corte guardado, Consultas habría
# pagado el cruce completo en su lugar.
#
# Regla: Consultas entra al warm start si tiene corte guardado o si el cruce ya
# está en memoria. Si no, queda "skipped" y la página lo pide en segundo plano
# después de entrar (`ACREDITACION_BACKGROUND_SCOPES` en
# AcreditacionMonitoreoPage.tsx), que es lo que ya pasaba cuando el warm start
# se quedaba sin presupuesto.

#' ¿Se deja Consultas fuera del warm start?
#' @keywords internal
.project_warmup_acr_consultas_diferir <- function(sid) {
  s <- session_get(sid)
  snapshot <- s$monitoreo_snapshot %||% NULL
  if (!is.list(snapshot) || !is.data.frame(snapshot$data) || !nrow(snapshot$data)) return(FALSE)
  # Con el cruce en memoria (el avance se construyó en este proceso) sale barato.
  if (length(ls(.monitoreo_reconciliacion_memo, all.names = TRUE))) return(FALSE)
  guardado <- tryCatch({
    sources <- monitoreo_normalize_sources(s$monitoreo_sources %||% list())
    derived <- monitoreo_state_derived(sid, s, sources)
    # La misma configuración con la que `.monitoreo_state_payload` arma la clave.
    cfg <- .monitoreo_supervision_rondas_en_cfg(derived$cfg, s)
    key_info <- .monitoreo_acr_cache_key_info(snapshot, derived$display_data, cfg, report_scope = "queries_summary")
    !is.null(.monitoreo_acr_cache_lookup(snapshot, key_info))
  }, error = function(e) FALSE)
  !isTRUE(guardado)
}

#' Resultado del alcance aplazado, con la forma de los demás.
#' @keywords internal
.project_warmup_acr_consultas_aplazada <- function(scope) {
  list(
    scope = scope,
    status = "skipped",
    elapsed_ms = 0L,
    message = "Se prepara al entrar"
  )
}
