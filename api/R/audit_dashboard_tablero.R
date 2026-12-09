# El Dashboard de los proyectos sintéticos de auditoría (audit_reference.R, audit_projects.R).
#
# Antes se sembraba la configuración del tablero anterior (`dashboard_config`, `dashboard_curacion` y su
# fuente). Ese motor se retiró (ADR 0159): ahora se siembra el tablero (ADR 0151) con la plantilla Panorama,
# armada sobre la base predeterminada del proyecto, con el título y el subtítulo de la auditoría.

#' Siembra el tablero de un proyecto de auditoría con la plantilla Panorama
#' @param sid Sesión del proyecto ya cargado (con su base).
#' @param titulo,subtitulo Identidad del tablero.
#' @return El documento guardado, invisible.
#' @keywords internal
.audit_sembrar_tablero <- function(sid, titulo, subtitulo = "") {
  armado <- .tablero_plantilla(sid, "panorama")
  doc <- armado$documento
  doc$identidad$titulo <- .tablero_texto(titulo %||% "", 200L)
  doc$identidad$subtitulo <- .tablero_texto(subtitulo %||% "", 200L)
  out <- .tablero_guardar(sid, doc, .tablero_leer(session_get(sid))$revision)
  invisible(out)
}
