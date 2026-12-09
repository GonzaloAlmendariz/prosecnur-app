# =============================================================================
# monitoreo_recalcular.R — Monitoreo › Actualizar › Recalcular
#
#   POST /api/monitoreo/recalcular   recalcula el tablero con la configuración
#                                    vigente, sin leer las fuentes
#
# Un cambio de configuración (confirmar estados, metas, filtros) deja el corte
# "Por recalcular": las filas siguen siendo las de la última lectura y solo
# cambia cómo se cuentan. Recalcular arma el tablero con esa configuración y
# limpia la marca. Un cambio de fuentes (subir o cambiar una) no se resuelve
# así: faltan filas que solo trae una lectura, y la marca queda hasta entonces.
# (checklist-cierre-revamp-monitoreo-2026-12-06, ítem 23)
# =============================================================================

#' Marca el corte como pendiente de recalcular y guarda el motivo.
#' `motivo = "fuentes"` exige una lectura; `"configuracion"` se resuelve con
#' Recalcular. El estado previo de generación se guarda para devolverlo.
#' @noRd
.monitoreo_marcar_por_recalcular <- function(snapshot, motivo = c("configuracion", "fuentes")) {
  motivo <- match.arg(motivo)
  if (!is.list(snapshot)) return(snapshot)
  previo <- .monitoreo_scalar(snapshot$generation_status, "")
  if (!identical(previo, "stale")) snapshot$generation_status_previo <- previo
  snapshot$generation_status <- "stale"
  snapshot$pending_regeneration <- TRUE
  # Una vez que faltan fuentes, un cambio de configuración no lo borra.
  if (identical(motivo, "fuentes") || isTRUE(snapshot$pending_fuentes)) snapshot$pending_fuentes <- TRUE
  snapshot
}

#' Estado de generación que ve la barra del modo.
#' Un proyecto recién abierto trae el corte sin `generation_status` (el
#' `.pulso` no guarda lo derivable) y el tablero se arma con la configuración
#' vigente. Antes eso se leía como "stale": la barra decía "Por recalcular"
#' al abrir y Recalcular no lo limpiaba, porque no había nada pendiente. Sin
#' estado guardado, un corte con fecha de generación está al día; uno sin
#' fecha sigue pendiente.
#' @noRd
.monitoreo_estado_de_generacion <- function(snapshot, filas) {
  guardado <- if (is.list(snapshot)) snapshot$generation_status else NULL
  if (!is.null(guardado)) return(guardado)
  if (!isTRUE(filas > 0L)) return("")
  generado <- if (is.list(snapshot)) .monitoreo_scalar(snapshot$generated_at %||% snapshot$synced_at, "") else ""
  if (nzchar(generado)) "complete" else "stale"
}

#' Recalcula el corte de la sesión con la configuración vigente.
#' Devuelve list(recalculado, motivo) y deja el snapshot sin la marca cuando
#' solo cambió la configuración.
#' @noRd
monitoreo_recalcular_sesion <- function(sid) {
  snapshot <- session_get(sid)$monitoreo_snapshot %||% NULL
  if (!is.list(snapshot) || !isTRUE(snapshot$pending_regeneration)) {
    return(list(recalculado = FALSE, motivo = "al_dia"))
  }
  if (isTRUE(snapshot$pending_fuentes)) {
    return(list(recalculado = FALSE, motivo = "fuentes"))
  }
  previo <- .monitoreo_scalar(snapshot$generation_status_previo, "")
  snapshot$generation_status <- if (nzchar(previo) && !identical(previo, "stale")) previo else "complete"
  snapshot$pending_regeneration <- FALSE
  snapshot$generation_status_previo <- NULL
  snapshot$pending_fuentes <- NULL
  session_set(sid, "monitoreo_snapshot", snapshot)
  # El tablero se arma con la configuración vigente en la próxima lectura del
  # estado (build lazy de monitoreo_perf.R); se sueltan los caches por si
  # alguno quedó con la configuración anterior.
  .monitoreo_invalidate_dashboard_caches(sid)
  list(recalculado = TRUE, motivo = "configuracion")
}

mount_monitoreo_recalcular <- function(pr) {
  pr |>
    plumber::pr_post("/api/monitoreo/recalcular", wrap_endpoint(function(req, res, ...) {
      c(list(ok = TRUE), monitoreo_recalcular_sesion(.monitoreo_session(req, res)))
    }))
}
