# lamina_texto.R — título, folio y sitio del cuerpo de la lámina de texto (conclusiones, objetivos, `p_slide_texto`).
#
# Esta lámina escribía su título en el marcador de la plantilla: salía sin la barra del título, sin folio y con el título a
# otra altura que las demás, y un título de tres líneas pisaba el cuerpo (conclusiones de dos informes, 2026-12-28). Ahora
# usa el título y el pie de todas las láminas (`.lam_titulo`, `.lam_pie`), y su cuerpo baja cuando el título lo necesita.

#' Dibuja el título y el folio de la lámina de texto
#' @param pt Tamaño del título elegido en Formato para las láminas de texto (`size_titulo_slide`).
#' @keywords internal
.lam_texto_marco <- function(doc, titulo, ante = NULL, pt = NULL) {
  viejo <- options(prosecnur.lam_titulo_pt = pt); on.exit(options(viejo), add = TRUE)
  .lam_pie(.lam_titulo(doc, titulo, ante = ante), NULL, length(doc))
}

#' El cuerpo de la lámina de texto, más abajo si el título termina dentro de él
#' @param spec El del contrato (`contract$slots$text`), con su `loc` leído de la plantilla.
#' @keywords internal
.lam_texto_cuerpo_lugar <- function(spec, titulo, pt = NULL) {
  viejo <- options(prosecnur.lam_titulo_pt = pt); on.exit(options(viejo), add = TRUE)
  if (is.null(spec$loc)) return(spec)
  baja <- .lam_titulo_fin(titulo) + 0.2 - spec$loc$top
  if (baja <= 0.02) return(spec)
  spec$loc$top <- spec$loc$top + baja; spec$loc$height <- max(1, spec$loc$height - baja)
  spec
}
