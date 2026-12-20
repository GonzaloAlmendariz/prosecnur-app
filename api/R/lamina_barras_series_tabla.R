# Barras de varias series con la tabla de datos del radar entre públicos (R12-4)
#
# El radar entre públicos dibujado en barras puede pedir su tabla de datos (`tabla = "si"`). La tabla viaja adjunta al
# gráfico (`.tabla_nativa_adjuntar`, con `lugar_auto`) y su sitio (al costado, debajo u omitida) se decide con el cajón
# real (`.lam_tabla_costado_geom`). La lámina nativa de barras de varias series le cede ese sitio y la emite como tabla
# de PowerPoint con el estilo de la familia (`.tabla_nativa_familia_ft`), igual que la ruta anterior.

#' Cajón de las barras y sitio de la tabla de datos, si el gráfico la lleva
#'
#' @param p Gráfico con `pulso_series_espec`.
#' @param leyenda_abajo La leyenda va bajo las barras.
#' @param avisar Emitir el aviso de tabla achicada u omitida (sólo al dibujar, no al decidir si cabe).
#' @return `list(caja = c(x, y, w, h), tabla = NULL | geometría de `.lam_tabla_costado_geom`)`.
#' @keywords internal
.lam_barras_series_caja_tabla <- function(p, leyenda_abajo, avisar = FALSE) {
  caja <- .lam_barras_series_caja(leyenda_abajo)
  nat <- if (is.null(p)) NULL else .tabla_nativa_de(p)
  if (is.null(nat) || !isTRUE((nat$estilo %||% list())$lugar_auto)) return(list(caja = caja, tabla = NULL))
  loc <- list(left = caja[1], top = caja[2], width = caja[3], height = caja[4])
  tab <- if (avisar) .tabla_nativa_geom(p, loc) else suppressMessages(.tabla_nativa_geom(p, loc))
  if (is.null(tab)) return(list(caja = caja, tabla = NULL))
  caja[3] <- max(0.5, tab$graf_w); caja[4] <- max(0.5, tab$graf_h)
  list(caja = caja, tabla = tab)
}

#' Emite la tabla de datos en su sitio, como tabla nativa
#' @keywords internal
.lam_barras_series_tabla_emitir <- function(doc, p, tab) {
  if (is.null(tab)) return(doc)
  nat <- .tabla_nativa_de(p)
  ft <- .tabla_nativa_flextable(nat$tabla, utils::modifyList(nat$estilo, list(ancho_in = tab$width, anchos_in = tab$ws)),
                                font_family_default = "Arial")
  officer::ph_with(doc, value = ft, location = officer::ph_location(left = tab$left, top = tab$top, width = tab$width,
                                                                     height = tab$height))
}
