# Color del título de las láminas nativas
#
# Formato › Portada, títulos, sección y pie escribe `presets.base.color_titulo_slide`. El título de las láminas que no
# arma el motor nativo lo lee en `reporte_plan_ppt.R`; `.lam_titulo()` (lamina_compositor.R) pintaba siempre el coral
# del estándar, así que el color elegido no llegaba ni a la vista previa ni al PowerPoint de esas láminas.
# `.lam_titulo_color_fijar()` deja el color del informe en `prosecnur.lam_titulo_color` mientras corre el plan.

#' Fija el color del título de las láminas nativas para el render del plan
#' @return Opciones previas para `on.exit(options(.))`; lista vacía si el informe no declara color.
#' @keywords internal
.lam_titulo_color_fijar <- function(presets) {
  base <- (presets %||% list())$base %||% list()
  v <- base$args$color_titulo_slide %||% base$color_titulo_slide
  v <- toupper(trimws(as.character(v %||% "")[1]))
  if (is.na(v) || !grepl("^#[0-9A-F]{6}$", v)) return(list())
  options(prosecnur.lam_titulo_color = v)
}

#' Color del título de la lámina nativa: el del informe o el coral del estándar
#' @keywords internal
.lam_titulo_color <- function() getOption("prosecnur.lam_titulo_color") %||% .std_color("coral")
