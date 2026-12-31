# =============================================================================
# lamina_pie_capitulo.R: el nombre del capítulo junto al número de lámina
# =============================================================================
#
# Opcional y apagado de fábrica (Gonzalo, 2026-12-29). Con `formato_informe.capitulo_pie = "si"` el pie lleva, a la izquierda
# del número, el título del último separador antes de la lámina, con la misma letra del número. La base manda: si su texto
# llega hasta ahí, el capítulo se corta con puntos suspensivos y, si ni así deja leerse, no sale en esa lámina.

.lam_capitulo_estado <- new.env(parent = emptyenv())

#' Fija si el pie lleva el capítulo en todo el informe
#' @keywords internal
.lam_capitulo_pie_fijar <- function(presets) {
  v <- tolower(as.character(.graficos_formato_base_clave(presets, "capitulo_pie") %||% "")[1])
  options(prosecnur.capitulo_pie = if (identical(v, "si")) TRUE)
}

#' ¿El informe pide el capítulo en el pie?
#' @keywords internal
.lam_capitulo_pie_activo <- function() isTRUE(getOption("prosecnur.capitulo_pie"))

#' Capítulo vigente de cada lámina del plan; `NA` antes del primer separador y en los separadores
#' @keywords internal
.lam_capitulos_del_plan <- function(plan) {
  vigente <- NA_character_
  vapply(plan, function(slide) {
    if (identical(slide$.slide_type, "section")) {
      if (!identical((slide$meta %||% list())$nivel, "subcapitulo")) {
        t <- trimws(gsub("\\s+", " ", as.character(slide$slots$title %||% slide$title %||% "")[1]))
        vigente <<- if (is.na(t) || !nzchar(t)) NA_character_ else t
      }
      return(NA_character_)
    }
    vigente
  }, character(1), USE.NAMES = FALSE)
}

#' Deja a mano el capítulo de la lámina que se dibuja (`.lam_avisos_paso`); la vista previa manda el suyo por opción
#' @keywords internal
.lam_capitulo_paso <- function(plan, i) {
  e <- .lam_capitulo_estado
  if (i == 1L) e$capitulos <- if (.lam_capitulo_pie_activo()) .lam_capitulos_del_plan(plan)
  e$actual <- if (is.null(e$capitulos)) NULL else e$capitulos[i]
  invisible(NULL)
}

#' El capítulo de la lámina en curso, o `NULL`
#' @keywords internal
.lam_capitulo_actual <- function() {
  if (!.lam_capitulo_pie_activo()) return(NULL)
  t <- getOption("prosecnur.lam_capitulo_previa") %||% .lam_capitulo_estado$actual
  if (is.null(t) || is.na(t[1]) || !nzchar(t[1])) NULL else as.character(t[1])
}

#' El texto del capítulo que entra en un ancho (in); `NULL` si no queda lugar para leerlo
#' @keywords internal
.lam_capitulo_recortar <- function(texto, w, pt) {
  ancho <- function(t) .lam_ancho_tinta(t, pt, FALSE) + 0.2
  if (ancho(texto) <= w) return(texto)
  palabras <- strsplit(texto, " ", fixed = TRUE)[[1]]
  for (k in rev(seq_along(palabras)[-1]) - 1L) {
    t <- paste0(sub("[,;:.]+$", "", paste(palabras[seq_len(k)], collapse = " ")), "\u2026")
    if (ancho(t) <= w) return(if (k >= 2L && nchar(t) >= nchar(texto) / 2) t)   # menos de la mitad ya no identifica al capítulo
  }
  NULL
}

#' Dibuja el capítulo a la izquierda del número de lámina
#' @param x_num Donde empieza la tinta del número (in). @param x_base Donde termina la tinta de la base (in).
#' @keywords internal
.lam_capitulo_dibujar <- function(lz, x_num, x_base) {
  cap <- .lam_capitulo_actual(); if (is.null(cap)) return(invisible(lz))
  s <- .lam_secundario(); x1 <- x_num - 0.08
  w <- min(.std_comp("pie", "capitulo_max"), x1 - x_base - 0.25)
  t <- if (w > 0.8) .lam_capitulo_recortar(cap, w, s$pt)
  if (is.null(t)) return(invisible(lz))
  .lam_txt(lz, t, x1 - w, .std_comp("pie", "base_y"), w, 0.3, s$pt, s$color, align = "right", nombre = "Capitulo lamina", una_linea = TRUE)
  .lam_linea(lz, x1, .std_comp("pie", "base_y") + 0.08, x1, .std_comp("pie", "base_y") + 0.23, .std_color("filete"), pt = 0.75, nombre = "Capitulo filete")
  invisible(lz)
}

#' El capítulo de una lámina de la vista previa, si el informe lo pide (el plan guardado, en el formato del editor)
#' @keywords internal
.preview_capitulo <- function(plan_slides, slide_id, presets) {
  if (!identical(tolower(.graficos_formato_base_clave(presets, "capitulo_pie")), "si") || is.null(slide_id)) return(NULL)
  ids <- vapply(plan_slides %||% list(), function(x) as.character(x$id %||% "")[1], ""); i <- match(as.character(slide_id)[1], ids)
  if (is.na(i)) return(NULL)
  plan <- lapply(plan_slides[seq_len(i)], function(x) list(
    .slide_type = if (identical(as.character(x$tipo %||% "")[1], "p_slide_seccion")) "section" else "graficos_1",
    slots = list(title = (x$payload %||% list())$titulo), meta = (x$payload %||% list())$meta))
  cap <- .lam_capitulos_del_plan(plan)[i]
  if (is.na(cap)) NULL else cap
}
