# Sesion que queda atras al abrir otro proyecto (casos limite, 2026-12-09).
#
# `POST /api/project/open` carga el .pulso en una sesion nueva y el cliente
# cambia a ella; la sesion desde la que se pidio quedaba viva en memoria y en
# disco hasta cerrar la app. Medido con acnur_acg (7 MB): cada reapertura sumaba
# entre 150 y 450 MB al proceso de R, y a la quinta el sistema lo mato por
# memoria (la app quedo sin motor).
#
# Ahora, si la apertura sale bien, la sesion anterior de quien la pidio se
# borra, salvo que tenga cambios sin guardar: esa se conserva entera, como
# antes. Solo la del pedido: otra pestaña con su propia sesion no se toca.
#
# Se borra con espera (`.PULSO_ESPERA_SESION_ANTERIOR_S`): una consulta de la
# pagina anterior que salio antes del cambio y llega despues responderia
# E_NO_SESSION, y el cliente lo toma como sesion perdida (borra la sesion que
# recuerda, que ya es la nueva, y muestra el aviso). Pasada la espera ya no hay
# consultas con la sesion vieja. Al borrar se vuelve a mirar si tiene cambios.

.PULSO_ESPERA_SESION_ANTERIOR_S <- 60

#' Programa el borrado de la sesion `sid_anterior` tras abrir `sid_nueva`.
#' Devuelve TRUE si quedo programado.
#' @keywords internal
.pulso_programar_soltar_sesion <- function(sid_anterior, sid_nueva, espera = .PULSO_ESPERA_SESION_ANTERIOR_S) {
  if (is.null(sid_anterior) || !nzchar(sid_anterior %||% "") || identical(sid_anterior, sid_nueva)) return(FALSE)
  if (is.null(session_get(sid_anterior, required = FALSE))) return(FALSE)
  force(sid_nueva)
  later::later(function() .pulso_soltar_sesion_anterior(sid_anterior, sid_nueva), delay = espera)
  TRUE
}

#' Borra la sesion `sid_anterior` tras abrir `sid_nueva`, si no tiene cambios
#' sin guardar. Devuelve TRUE si la borro.
#' @keywords internal
.pulso_soltar_sesion_anterior <- function(sid_anterior, sid_nueva) {
  if (is.null(sid_anterior) || !nzchar(sid_anterior %||% "") || identical(sid_anterior, sid_nueva)) return(FALSE)
  s <- session_get(sid_anterior, required = FALSE)
  if (is.null(s)) return(FALSE)
  if (isTRUE(s$project_dirty)) return(FALSE)
  # Su preparación u otro trabajo en curso no sigue gastando memoria por nadie.
  .pulso_cancelar_jobs_de_sesion(sid_anterior)
  # Una apertura que salio bien no falla porque no se pudo limpiar la anterior.
  tryCatch(isTRUE(session_delete(sid_anterior)), error = function(e) {
    message(sprintf("[prosecnur-app] no se pudo borrar la sesion anterior %s: %s", sid_anterior, conditionMessage(e)))
    FALSE
  })
}

#' Cancela los trabajos en curso de la sesion `sid`. Devuelve cuantos cancelo.
#' @keywords internal
.pulso_cancelar_jobs_de_sesion <- function(sid) {
  n <- 0L
  for (id in ls(.jobs)) {
    j <- .jobs[[id]]
    if (identical(j$sid, sid) && identical(j$status, "running")) {
      if (isTRUE(tryCatch(job_cancel(id), error = function(e) FALSE))) n <- n + 1L
    }
  }
  n
}
