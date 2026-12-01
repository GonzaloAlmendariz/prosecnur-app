# =============================================================================
# Escritura conjunta de indicadores y calculadas (ADR 0153 §1 y §3), F1.5
# =============================================================================
#
# El documento `indicadores` y las calculadas que materializan su valor por caso
# (`estudio$bases[[b]]$variables_calculadas`, marcadas `indicador = <id>`) se
# escriben juntos o no se escribe nada. El orden es deliberado:
#   1. el documento, por el escritor único (`.indicadores_guardar`): si la
#      revisión no es la vigente (409) o el documento no valida (422), la sesión
#      queda como estaba y las calculadas no se tocan;
#   2. las calculadas de cada base. Si algo falla aquí, la sesión vuelve a la
#      foto tomada antes del paso 1, documento incluido.
# Lo usan la migración (indicadores_migracion.R) y el guardado por base
# (indicadores_servicio.R).

#' Guarda el documento y reemplaza las calculadas de las bases indicadas
#'
#' @param calcs_por_base lista nombrada base -> calculadas completas de la base,
#'   ya validadas (`indicadores_caso_validar_conjunto`).
#' @return el documento guardado.
#' @keywords internal
.indicadores_escribir <- function(sid, documento, calcs_por_base, expected_revision) {
  foto <- session_get(sid)
  guardado <- .indicadores_guardar(sid, documento, expected_revision)
  tryCatch({
    for (b in names(calcs_por_base)) {
      s <- session_get(sid)
      s$estudio$bases[[b]]$variables_calculadas <- calcs_por_base[[b]]
      .session_env[[sid]] <- s
      .base_variables_tras_mutar(sid, b)
    }
  }, error = function(e) {
    .session_env[[sid]] <- foto
    stop(e)
  })
  guardado
}
