# =============================================================================
# monitoreo_rellamadas.R — el momento de una rellamada, corregido a mano
# =============================================================================
#
# La agenda de rellamadas (Control › Insistencia y Control › Reintentos) lee el
# momento de las columnas de la hoja o de la observación del operador. Cuando esa
# lectura no corresponde, quien coordina la cambia en la app: eso es lo que se
# guarda aquí. La hoja no se toca.
#
# Clave de sesión persistible `monitoreo_rellamadas`: lista de
#   {codigo, fecha (AAAA-MM-DD o ""), hora (0 a 23 o NA), fila}
# Con fecha y hora vacías, el caso quedó "sin momento" a propósito. `fila` es lo
# que decía la hoja al corregir (fecha, intentos y status): con una llamada
# nueva la fila cambia y la corrección deja de valer. Sin nombres ni textos.
#
#   GET    /api/monitoreo/rellamadas
#   POST   /api/monitoreo/rellamadas {codigo, fecha, hora, fila}
#   DELETE /api/monitoreo/rellamadas?codigo=   vuelve a lo que dice la hoja
# =============================================================================

.monitoreo_rellamadas_de_sesion <- function(s) {
  x <- s$monitoreo_rellamadas
  if (is.list(x)) unname(Filter(function(r) is.list(r) && nzchar(.monitoreo_scalar(r$codigo, "")), x)) else list()
}

.monitoreo_rellamadas_guardar <- function(sid, x) {
  session_set(sid, "monitoreo_rellamadas", x)
  .monitoreo_mark_project_dirty_if_open(sid)
}

.monitoreo_rellamadas_sin <- function(x, codigo) {
  clave <- .monitoreo_nombre_clave(codigo)
  Filter(function(r) !identical(.monitoreo_nombre_clave(r$codigo), clave), x)
}

#' Guarda el momento elegido para un caso; reemplaza al anterior.
#' @noRd
monitoreo_rellamada_guardar <- function(sid, codigo, fecha = NULL, hora = NULL, fila = NULL) {
  codigo <- trimws(.monitoreo_scalar(codigo, ""))
  fecha <- .monitoreo_scalar(fecha, "")
  hora <- .monitoreo_scalar(hora, "")
  h <- if (nzchar(hora)) suppressWarnings(as.integer(hora)) else NA_integer_
  fecha_mal <- nzchar(fecha) && (!grepl("^\\d{4}-\\d{2}-\\d{2}$", fecha) || is.na(as.Date(fecha, optional = TRUE)))
  if (!nzchar(codigo) || fecha_mal || (nzchar(hora) && (is.na(h) || h < 0L || h > 23L))) {
    stop_api(422, "E_MONITOREO_RELLAMADA", "El momento de la rellamada necesita un caso, una fecha AAAA-MM-DD y una hora de 0 a 23.",
             list(codigo = codigo, fecha = fecha, hora = hora))
  }
  x <- .monitoreo_rellamadas_sin(.monitoreo_rellamadas_de_sesion(session_get(sid)), codigo)
  x <- c(x, list(list(codigo = codigo, fecha = fecha, hora = h, fila = .monitoreo_scalar(fila, ""))))
  .monitoreo_rellamadas_guardar(sid, x)
  x
}

#' Quita el momento elegido: vuelve a regir lo que dice la hoja.
#' @noRd
monitoreo_rellamada_quitar <- function(sid, codigo) {
  antes <- .monitoreo_rellamadas_de_sesion(session_get(sid))
  x <- .monitoreo_rellamadas_sin(antes, .monitoreo_scalar(codigo, ""))
  if (length(x) != length(antes)) .monitoreo_rellamadas_guardar(sid, x)
  x
}

mount_monitoreo_rellamadas <- function(pr) {
  ruta <- "/api/monitoreo/rellamadas"
  pr |>
    plumber::pr_get(ruta, wrap_endpoint(function(req, res, ...) {
      list(ok = TRUE, rellamadas = .monitoreo_rellamadas_de_sesion(session_get(.monitoreo_session(req, res))))
    })) |>
    plumber::pr_post(ruta, wrap_endpoint(function(req, res, ...) {
      b <- .monitoreo_parse_body(req)
      list(ok = TRUE, rellamadas = monitoreo_rellamada_guardar(.monitoreo_session(req, res), b$codigo, b$fecha, b$hora, b$fila))
    })) |>
    plumber::pr_delete(ruta, wrap_endpoint(function(req, res, codigo = NULL, ...) {
      list(ok = TRUE, rellamadas = monitoreo_rellamada_quitar(.monitoreo_session(req, res), codigo))
    }))
}
