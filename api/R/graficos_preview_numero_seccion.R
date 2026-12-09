# Número del separador en la vista previa de una lámina.
#
# El export numera los separadores sobre el plan entero (`.lam_secciones_numeradas`). La vista previa arma un
# mini-plan de una sola lámina, así que todo separador salía "CAPÍTULO 1" aunque el índice listara cinco capítulos
# (barrida de Procesamiento, 9 dic 2026, proyecto multiactor). Aquí se le escribe a la lámina el número que el export
# le daría, salvo que ya fije uno.

#' Número que el export le da al separador `slide_id`
#'
#' @param plan_slides Láminas del plan guardado, en el formato del editor (`id`, `tipo`, `payload`).
#' @param slide_id Id de la lámina separadora.
#' @return `"3"` para un capítulo, `"3.2"` para un subcapítulo (o `"2"` si no hay capítulo antes), o `NULL` si la
#'   lámina no está en el plan o no es separador.
#' @keywords internal
.preview_numero_seccion <- function(plan_slides, slide_id) {
  if (is.null(slide_id) || !nzchar(as.character(slide_id)[1])) return(NULL)
  n_cap <- 0L; n_sub <- 0L; cap_numero <- NA_character_
  for (x in plan_slides %||% list()) {
    if (!identical(as.character(x$tipo %||% "")[1], "p_slide_seccion")) next
    meta <- (x$payload %||% list())$meta %||% list()
    if (identical(meta$nivel, "subcapitulo")) {
      n_sub <- n_sub + 1L
      numero <- as.character(meta$numero %||% if (is.na(cap_numero)) n_sub else paste0(cap_numero, ".", n_sub))[1]
    } else {
      n_cap <- n_cap + 1L; n_sub <- 0L
      cap_numero <- as.character(meta$numero %||% n_cap)[1]
      numero <- cap_numero
    }
    if (identical(as.character(x$id %||% "")[1], as.character(slide_id)[1])) return(numero)
  }
  NULL
}

#' La lámina separadora de la vista previa con el número que tiene en el informe
#' @keywords internal
.preview_con_numero_seccion <- function(slide, plan_slides) {
  if (!identical(as.character(slide$tipo %||% "")[1], "p_slide_seccion")) return(slide)
  meta <- (slide$payload %||% list())$meta %||% list()
  if (!is.null(meta$numero)) return(slide)
  numero <- .preview_numero_seccion(plan_slides, slide$id)
  if (is.null(numero)) return(slide)
  meta$numero <- numero
  slide$payload$meta <- meta
  slide
}
