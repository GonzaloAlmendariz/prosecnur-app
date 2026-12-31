# =============================================================================
# lamina_orden_publicos.R: los públicos conservan su lugar en las láminas de un capítulo
# =============================================================================
#
# Aprobado por Gonzalo el 2026-12-29, como opción del capítulo. De fábrica cada escala entre públicos se ordena por su Top
# Two Box y los públicos cambian de lugar de una lámina a otra, que sirve cuando la lámina se lee sola. Con
# `meta$orden_publicos = "fijo"` en el separador, dentro de cada pregunta los públicos van en el orden en que aparecen por
# primera vez en el capítulo. Las preguntas de una misma lámina se siguen ordenando por su Top Two Box, y los niveles de un
# cruce conservan el orden del cuestionario, como siempre.

.lam_orden_publicos_estado <- new.env(parent = emptyenv())

#' Deja a mano si el capítulo de la lámina que se dibuja pide el mismo orden (`.lam_avisos_paso`)
#' @keywords internal
.lam_orden_publicos_paso <- function(plan, i) {
  e <- .lam_orden_publicos_estado; s <- plan[[i]]
  if (i == 1L) { e$fijo <- FALSE; e$vistos <- character(0) }
  if (is.list(s) && identical(s$.slide_type, "section") && !identical((s$meta %||% list())$nivel, "subcapitulo")) {
    e$fijo <- identical(as.character((s$meta %||% list())$orden_publicos %||% "")[1], "fijo"); e$vistos <- character(0)
  }
  invisible(NULL)
}

#' ¿Rige el mismo orden en esta lámina? La vista previa de una lámina suelta manda el suyo por opción
#' @keywords internal
.lam_orden_publicos_fijo <- function() isTRUE(getOption("prosecnur.lam_orden_publicos_previa") %||% .lam_orden_publicos_estado$fijo)

#' El orden de las filas de una escala: por Top Two Box y, si el capítulo lo pide, con los públicos en su lugar
#' @param el Elemento del plan: sus variables dicen si cada fila es un público.
#' @keywords internal
.espec_ordenar_filas <- function(espec, el = NULL) {
  espec <- .espec_ordenar_por_box(espec)
  if (!.lam_orden_publicos_fijo()) return(espec)
  f <- espec$filas; idx <- espec$orden$aplicado; con_actor <- !all(is.na(f$grupo_id))
  fuentes <- vapply(as.character(unlist(el$vars)), function(v) .graficos_ref_parts(v)$source, "")
  if (!con_actor && (length(fuentes) < 2L || anyDuplicated(fuentes))) return(espec)   # una batería de afirmaciones, no públicos
  e <- .lam_orden_publicos_estado; nombre <- trimws(as.character(f$rotulo))
  e$vistos <- unique(c(e$vistos, nombre[espec$orden$origen[!f$es_total[espec$orden$origen]]]))
  grupo <- if (con_actor) as.character(f$grupo_id) else rep("", NROW(f)); grupo[is.na(grupo)] <- ""
  espec$orden$aplicado <- idx[order(match(grupo[idx], unique(grupo[idx])), !f$es_total[idx], match(nombre[idx], e$vistos))]
  espec$orden$criterio <- "publicos_del_capitulo"
  espec
}

#' ¿El separador del capítulo de una lámina de la vista previa pide el mismo orden? (el plan guardado, en el formato del editor)
#' @keywords internal
.preview_orden_publicos <- function(plan_slides, slide_id) {
  ids <- vapply(plan_slides %||% list(), function(x) as.character(x$id %||% "")[1], ""); i <- match(as.character(slide_id %||% NA)[1], ids)
  if (is.na(i)) return(FALSE)
  for (x in rev(plan_slides[seq_len(i)])) {
    m <- (x$payload %||% list())$meta %||% list()
    if (identical(as.character(x$tipo %||% "")[1], "p_slide_seccion") && !identical(m$nivel, "subcapitulo")) return(identical(as.character(m$orden_publicos %||% "")[1], "fijo"))
  }
  FALSE
}
