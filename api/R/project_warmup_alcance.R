# project_warmup_alcance.R: qué se prepara al abrir un proyecto y cuándo se deja de preparar.

# Un `.pulso` guarda la configuración de Hojas de ruta aunque el módulo no se use: el estudio de aulas,
# el telefónico y el multiactor llevan una con cero territorios. Prepararla cargaba el marco y los mapas,
# entre 25 y 29 segundos de la apertura. Cuenta como uso un territorio elegido o un resultado calculado.
.project_warmup_hojas_ruta_en_uso <- function(s) {
  con_territorios <- function(cfg) {
    is.list(cfg) && length(unlist(cfg$territorios, use.names = FALSE)) > 0L
  }
  con_borrador <- function(ui) {
    is.list(ui) && length(unlist(ui$draft_territories, use.names = FALSE)) > 0L
  }
  con_resultados <- function(out) is.list(out) && any(lengths(out) > 0L)
  if (con_territorios(s$hojas_ruta_config) || con_borrador(s$hojas_ruta_ui_state) ||
      con_resultados(s$hojas_ruta_workspace_outputs)) {
    return(TRUE)
  }
  corridas <- s$hojas_ruta_runs
  if (!is.list(corridas)) return(FALSE)
  any(vapply(corridas, function(corrida) {
    is.list(corrida) && (con_territorios(corrida$config) || con_borrador(corrida$ui_state) ||
                           con_resultados(corrida$workspace_outputs))
  }, logical(1)))
}

# Etapas del seguimiento territorial que el estudio tiene. Campo se prepara siempre; el piloto, solo si es
# la etapa en curso, si tiene corrida en Hojas de ruta o si tiene una fuente o una fecha de inicio propias.
.project_warmup_etapas_territoriales <- function(s) {
  cfg <- s$monitoreo_config
  if (!is.list(cfg)) cfg <- s$monitoreo_snapshot$config
  territorial <- if (is.list(cfg) && is.list(cfg$territorial)) cfg$territorial else list()
  actual <- .monitoreo_scalar(territorial$active_route_phase, "")
  if (!actual %in% c("pilot", "field")) {
    # Sin etapa declarada el seguimiento empieza por el piloto.
    return(c("field", "pilot"))
  }
  fuente <- .monitoreo_territorial_normalize_phase_sources(territorial)$pilot
  inicio <- .monitoreo_territorial_normalize_phase_windows(territorial)$pilot$start_at
  hay_piloto <- identical(actual, "pilot") ||
    !is.null((s$hojas_ruta_runs %||% list())$pilot) ||
    nzchar(.monitoreo_scalar(fuente$source_id, "")) ||
    nzchar(.monitoreo_scalar(fuente$asset_uid, "")) ||
    nzchar(.monitoreo_scalar(inicio, ""))
  if (hay_piloto) c("field", "pilot") else "field"
}

#' Cancela la preparación en curso de la sesión `sid`. Devuelve cuántas canceló.
#'
#' Al cambiar de proyecto, la preparación del anterior seguía ocupando los núcleos y, al terminar, su
#' resultado se escribía en la sesión. Solo se cancelan preparaciones, que se repiten sin pérdida: una
#' exportación o una sincronización sigue su curso.
#' @keywords internal
.project_warmup_cancelar <- function(sid) {
  if (is.null(sid) || !nzchar(sid %||% "")) return(0L)
  n <- 0L
  for (id in ls(.jobs)) {
    j <- .jobs[[id]]
    if (!identical(j$sid, sid) || !identical(j$status, "running")) next
    if (!startsWith(as.character(j$kind %||% ""), "project.warmup")) next
    if (isTRUE(tryCatch(job_cancel(id), error = function(e) FALSE))) n <- n + 1L
  }
  n
}
