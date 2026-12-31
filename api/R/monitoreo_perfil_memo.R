# monitoreo_perfil_memo.R: la configuración del estudio se prepara una vez y se reutiliza.
#
# Las funciones del reporte reciben la configuración y la vuelven a preparar por su cuenta. En el resumen
# telefónico eso ocurría una vez por llamada: 7,533 preparaciones con 5 resultados distintos, y 58 segundos
# en los que el motor no atendía otra cosa. La preparación solo depende de su entrada (no lee la sesión, el
# reloj ni archivos), así que el resultado se guarda por el contenido exacto de la entrada: una decisión o
# un cambio nuevo en la configuración da otra clave y se vuelve a preparar.

.monitoreo_perfil_memo <- new.env(parent = emptyenv())

# Un estudio usa menos de diez entradas distintas. Al llegar al tope se vacía entero.
.MONITOREO_PERFIL_MEMO_MAX <- 64L

monitoreo_normalize_profile <- function(profile = list(), acreditacion = NULL) {
  clave <- digest::digest(list(profile, acreditacion), algo = "xxhash64")
  guardado <- get0(clave, envir = .monitoreo_perfil_memo, inherits = FALSE)
  if (!is.null(guardado)) return(guardado)
  out <- .monitoreo_normalize_profile_calcular(profile, acreditacion = acreditacion)
  if (length(ls(.monitoreo_perfil_memo)) >= .MONITOREO_PERFIL_MEMO_MAX) .monitoreo_perfil_memo_reset()
  assign(clave, out, envir = .monitoreo_perfil_memo)
  out
}

.monitoreo_perfil_memo_reset <- function() {
  rm(list = ls(.monitoreo_perfil_memo), envir = .monitoreo_perfil_memo)
  invisible(NULL)
}

# Público de cada fila según su fuente y su canal. Se resuelve por par distinto, no por fila: un estudio
# telefónico tiene miles de llamadas y pocas combinaciones.
.monitoreo_report_source_actores <- function(source_labels, profile, channels) {
  if (!length(source_labels)) return(character(0))
  fuente <- as.character(source_labels)
  canal <- as.character(channels)
  par <- paste(match(fuente, unique(fuente)), match(canal, unique(canal)))
  primeros <- which(!duplicated(par))
  valores <- vapply(primeros, function(i) {
    .monitoreo_report_source_actor("", fuente[[i]], profile, canal[[i]] %||% "")
  }, character(1))
  unname(valores[match(par, par[primeros])])
}
