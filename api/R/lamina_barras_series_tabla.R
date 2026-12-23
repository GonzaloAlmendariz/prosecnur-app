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
#' @return `list(caja = c(x, y, w, h), tabla = NULL | geometría de `.lam_tabla_costado_geom`)`; con la tabla de públicos al
#'   costado, `publicos` y `lugar` en vez de `tabla`.
#' @keywords internal
.lam_barras_series_caja_tabla <- function(p, leyenda_abajo, avisar = FALSE) {
  caja <- .lam_barras_series_caja(leyenda_abajo)
  nat <- if (is.null(p)) NULL else .tabla_nativa_de(p)
  pub <- .lam_barras_series_publicos(p, nat$estilo$tabla_info)
  if (!is.null(pub)) return(pub)
  if (is.null(nat) || !isTRUE((nat$estilo %||% list())$lugar_auto)) return(list(caja = caja, tabla = NULL))
  loc <- list(left = caja[1], top = caja[2], width = caja[3], height = caja[4])
  # Al decidir no se avisa: el mismo aviso sale una vez por lámina, y si lo gastaba la decisión, la tabla se omitía en silencio.
  tab <- .lam_tabla_costado_geom(nat$estilo, loc, avisar = avisar)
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

#' La tabla de públicos al costado de las barras: franja de color, leyenda debajo y cada fila junto a su criterio
#'
#' Las barras ceden el ancho de la tabla y, abajo, lo que pide su leyenda. `NULL` si no hay tabla, si sus columnas no se
#' emparejan con las series o si no cabe al costado: sigue la decisión anterior.
#' @keywords internal
.lam_barras_series_publicos <- function(p, info) {
  espec <- if (is.null(p)) NULL else .lam_bs_de(p)
  if (is.null(espec) || is.null(info)) return(NULL)
  tb <- .lam_tabla_publicos(info, espec$colores); cj <- .lam_barras_series_caja(FALSE)
  lugar <- .lam_tabla_publicos_lugar(tb, list(x0 = cj[1], y0 = cj[2], x1 = cj[1] + cj[3], y1 = cj[2] + cj[4]), .lam_tabla_m()$min_graf_w + 1.5)
  if (is.null(lugar)) return(NULL)
  M <- .std_comp("tabla_radar"); enc <- trimws(as.character(info$encabezado %||% "")[1])
  arriba <- M$franja + M$bajo_franja + (if (is.na(enc) || !nzchar(enc)) 0 else 0.3); abajo <- M$sobre_leyenda + 0.3 * lugar$filas_leyenda
  y0 <- cj[2]; yf <- cj[2] + cj[4]
  caja <- c(cj[1], y0 + arriba, lugar$graf_x1 - cj[1], yf - y0 - arriba - abajo)
  if (!isTRUE(.lam_barras_series_geom(espec, caja)$cabe)) return(NULL)   # la tabla no saca a las barras de la lámina nativa
  list(caja = caja, tabla = NULL, publicos = tb, lugar = lugar, y0 = y0, yf = yf)
}

#' Dibuja la tabla de públicos junto a las barras ya colocadas
#' @param ct Salida de `.lam_barras_series_caja_tabla`. @param G Geometría de las barras (`.lam_barras_series_dibujar`).
#' @keywords internal
.lam_barras_series_publicos_emitir <- function(doc, ct, G) {
  paso <- G$alto_grupo + G$gap_g
  .lam_tabla_publicos_dibujar(doc, ct$publicos, ct$lugar, G$y0 - G$gap_g / 2, paso, ct$y0, ct$yf, "barras_series")
}
