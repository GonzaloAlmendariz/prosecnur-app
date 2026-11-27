# Herencia del tablero anterior (ítem 13 del checklist de 2026-11-26, decisión de Gonzalo del 2026-11-27).
#
# El módulo Dashboard abre en el tablero nuevo. Un proyecto que ya tenía el tablero anterior
# (`dashboard_config`) y todavía no tiene el nuevo (`dashboard_tablero`) hereda solo el título y el logo,
# la primera vez que se lee el tablero:
#
#   titulo  `dashboard_config$titulo`, salvo el valor por defecto "Dashboard" (no es un título que
#           alguien haya escrito) o vacío.
#   logo    `dashboard_config$logo_data_uri`, una imagen incrustada sin identificador. Se registra como
#           imagen del tablero (`.tablero_imagen_registrar`, dashboard_tablero_imagenes.R) y el
#           documento la cita por su `file_id` en `identidad.logos[]`, con `logo_alt` como texto
#           alternativo ("Logo" si no lo tenía).
#
# Una sola vez: el documento heredado queda en la sesión (revisión 0) y la próxima lectura ya encuentra
# `dashboard_tablero`. No es una edición del usuario, así que no marca el proyecto como modificado: el
# estado de `project_dirty` se restituye tal como estaba. Viaja al `.pulso` cuando el proyecto se guarde.
#
# Un logo que el tablero no acepta (otro formato, más de 1 MB, medidas fuera de rango) no se hereda; el
# título sí. Se avisa por stderr con la causa, porque el lector ve el tablero sin logo y puede subirlo.

TABLERO_TITULO_ANTERIOR_POR_DEFECTO <- "Dashboard"

#' Lo que el tablero nuevo hereda del anterior: `list(titulo, logo_data_uri, logo_alt)`, o NULL si no
#' hay nada que heredar (sin `dashboard_config`, o ya existe `dashboard_tablero`).
#' @keywords internal
.tablero_herencia_anterior <- function(s) {
  if (!is.null(s[["dashboard_tablero"]])) return(NULL)
  cfg <- s[["dashboard_config"]]
  if (!is.list(cfg) || !length(cfg)) return(NULL)
  texto <- function(v) if (is.character(v) && length(v) == 1L && !is.na(v)) trimws(v) else ""
  titulo <- texto(cfg$titulo)
  if (identical(titulo, TABLERO_TITULO_ANTERIOR_POR_DEFECTO)) titulo <- ""
  logo <- texto(cfg$logo_data_uri)
  if (!nzchar(titulo) && !nzchar(logo)) return(NULL)
  list(titulo = titulo, logo_data_uri = logo, logo_alt = texto(cfg$logo_alt))
}

#' Hereda título y logo del tablero anterior, una sola vez y sin marcar el proyecto. Devuelve TRUE si
#' escribió el documento heredado.
#' @keywords internal
.tablero_heredar_anterior <- function(sid) {
  s <- session_get(sid)
  h <- .tablero_herencia_anterior(s)
  if (is.null(h)) return(invisible(FALSE))
  sucio <- s[["project_dirty"]]
  razones <- s[["project_dirty_reasons"]]
  doc <- .tablero_vacio()
  doc$identidad$titulo <- substr(h$titulo, 1L, 200L)
  if (nzchar(h$logo_data_uri)) {
    imagen <- tryCatch(.tablero_imagen_registrar(sid, "logo", h$logo_data_uri), api_error = function(e) {
      message("[tablero] El logo del tablero anterior no se hereda: ", conditionMessage(e))
      NULL
    })
    if (!is.null(imagen)) {
      alt <- if (nzchar(h$logo_alt)) h$logo_alt else "Logo"
      doc$identidad$logos <- list(list(id = imagen$id, alt = substr(alt, 1L, 200L)))
    }
  }
  limpio <- .tablero_normalizar(doc, base_activa = .tablero_base_activa_de_sesion(session_get(sid)))
  session_set_cache(sid, "dashboard_tablero", limpio)
  # Registrar la imagen pasa por `session_set` (marca el proyecto); se restituye el estado previo.
  session_set_cache(sid, "project_dirty", sucio)
  session_set_cache(sid, "project_dirty_reasons", razones)
  invisible(TRUE)
}
