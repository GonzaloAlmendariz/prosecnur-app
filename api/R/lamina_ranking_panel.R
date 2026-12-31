# =============================================================================
# lamina_ranking_panel.R — el ranking de una pregunta de ordenamiento en un panel de la lámina de dos o más gráficos
# =============================================================================
#
# La lámina de dos gráficos (`p_slide_2_graficos`, disposición `graficos_2` de las mixtas) dibujaba el ranking como
# imagen del gráfico de respaldo: otra letra, ejes de 0 a 100 % y el puesto pegado al rótulo ("1. Salud"). Aquí va con
# las mismas piezas de la lámina de un gráfico (`lamina_ranking.R`) en la caja del panel: puesto, rótulo, la forma
# elegida y la columna derecha, con el encabezado en dos líneas si hace falta y la leyenda bajo sus barras.

#' Geometría del ranking dentro de una caja (`x0`, `x1`, `y_cab`, `y1`)
#'
#' La columna derecha mide 0.95 in; el rótulo, lo que el más largo a 12 pt hasta un 27 % del panel (en dos líneas); la barra, el resto.
#' La leyenda de lugares (sólo la distribución) se reserva al pie de la caja con las filas que necesite.
#' @keywords internal
.lam_ranking_geo_caja <- function(rotulos, caja, filas_leyenda = 0L) {
  x0 <- caja$x0; x1 <- caja$x1; k <- length(rotulos)
  w_col <- 0.95
  x_rot <- x0 + 0.46
  fin_barra <- x1 - w_col - 0.12
  # Con filas de menos de 0.42 in un rótulo de dos líneas pisa la fila vecina: la columna de rótulos crece hasta el 38 %
  # del panel para que vayan en una.
  ancho_max <- if ((caja$y1 - caja$y_cab - 0.38) / max(1L, k) < 0.42) 0.38 else 0.27
  w_rot <- min(ancho_max * (x1 - x0), max(.lam_ancho_tinta(rotulos, 12), 0) + 0.3)
  x_barra <- x_rot + w_rot + 0.2
  ley_y <- caja$y1 - 0.3 * filas_leyenda
  y0 <- max(caja$y_cab + 0.38, caja$y0_piso %||% -Inf)
  y1 <- if (filas_leyenda > 0L) ley_y - 0.12 else caja$y1
  fl <- min(0.62, (y1 - y0) / max(1L, k), caja$fl_tope %||% Inf)
  list(ml = x0, x_badge = x0, w_badge = min(0.34, round(fl - 0.04, 2)), x_rot = x_rot, w_rot = w_rot, x_barra = x_barra, w_barra = fin_barra - x_barra,
       # El encabezado va sobre la primera fila: si la pareja la bajó (`.lam_ranking_parejas`), baja con ella.
       x_col = fin_barra + 0.12, w_col = w_col, y_cab = y0 - 0.38, y0 = y0, fl = fl, h_barra = min(0.4, fl * 0.62),
       ley_y = ley_y, h_cab = 0.46, panel = list(x0 = x0, x1 = x1))
}

#' Filas de leyenda que pide el ranking en un panel de ancho `w` (sólo la distribución lleva leyenda)
#' @keywords internal
.lam_ranking_filas_leyenda <- function(espec, w) {
  if (!(espec$forma %||% "distribucion") %in% c("distribucion", "dos_tonos") || !length(espec$categorias$rotulo)) return(0L)
  max(1L, length(.lam_leyenda_filas(espec$categorias$rotulo, w)))
}

#' Caja del ranking bajo la pregunta del panel: el encabezado de la columna derecha, hasta en dos líneas, va bajo ella
#' @keywords internal
.lam_ranking_caja_panel <- function(espec, x, y, w, h, dy) {
  top <- y + 0.3 + dy + 0.12
  list(x0 = x, x1 = x + w, y_cab = top + 0.16, y1 = y + h, filas_leyenda = .lam_ranking_filas_leyenda(espec, w),
       fl_tope = espec$pareja$fl, y0_piso = espec$pareja$y0)
}

#' Rankings lado a lado con las mismas opciones: la misma fila a la misma altura
#'
#' Cada panel calcula su alto de fila con su propio espacio (el de la distribución resta su leyenda), así que dos rankings de
#' la misma pregunta quedaban con las filas desfasadas. Los paneles de ranking de una misma fila de la lámina con el mismo
#' número de opciones toman la primera fila más baja y el alto de fila más chico del grupo.
#' @param geo_de función `(k) -> geometría de panel` del panel k (la de `.lam_panel_geo` con sus argumentos).
#' @keywords internal
.lam_ranking_parejas <- function(especs, P, ks, geo_de) {
  ks <- ks[vapply(ks, function(k) identical(especs[[k]]$tipo, "ranking"), TRUE)]
  if (length(ks) < 2L) return(especs)
  gs <- lapply(ks, geo_de)
  ok <- vapply(gs, function(g) identical(g$tipo, "ranking") && isTRUE(g$cabe), TRUE)
  ks <- ks[ok]; gs <- gs[ok]
  clave <- paste(vapply(ks, function(k) round(P[[k]]$y, 3), 0), vapply(ks, function(k) length(especs[[k]]$rotulos), 0L))
  for (cl in unique(clave)) {
    i <- which(clave == cl)
    if (length(i) < 2L) next
    par <- list(fl = min(vapply(gs[i], function(g) g$geo$fl, 0)), y0 = max(vapply(gs[i], function(g) g$geo$y0, 0)))
    for (j in i) especs[[ks[j]]]$pareja <- par
  }
  especs
}

#' Geometría de panel (`.lam_panel_geo`, lamina_mixtas.R): cabe con rótulos de dos líneas como máximo y filas de 0.26 in (13 opciones con leyenda)
#' @keywords internal
.lam_panel_ranking_geo <- function(espec, x, y, w, h, dy) {
  caja <- .lam_ranking_caja_panel(espec, x, y, w, h, dy)
  g <- .lam_ranking_geo_caja(espec$rotulos, caja, caja$filas_leyenda)
  pt <- .lam_ranking_pt_caja(espec$rotulos, g)
  cabe <- length(espec$rotulos) >= 1L && g$fl >= 0.26 && g$w_barra >= 1.6 && is.finite(pt)
  list(tipo = "ranking", geo = g, pt = pt, cabe = cabe)
}

#' Tamaño de los rótulos en una geometría dada (la regla de `.lam_ranking_pt`)
#' @keywords internal
.lam_ranking_pt_caja <- function(rotulos, geo) {
  for (pt in c(12, 11.5, 11, 10.5, 10)) {
    # En filas de menos de 0.42 in el rótulo no pasa del alto de su fila (con la tolerancia de 0.42 pisaba la vecina).
    tope <- if (geo$fl >= 0.42) max(geo$fl, 0.42) + 0.04 else geo$fl + 0.04
    # La medida del ancho es estimada: con 0.1 in de holgura un rótulo al límite ("Conversaciones con familiares" a 11 pt
    # en 2.28 in) no pasa por una línea y se parte en la lámina.
    if (all(vapply(rotulos, function(r) .lam_lineas(r, geo$w_rot - 0.1, pt) <= 2L && .lam_alto_txt(r, geo$w_rot - 0.1, pt) <= tope, TRUE))) return(pt)
  }
  NA_real_
}

#' Dibuja el ranking en su panel (`.lam_panel_mixto`)
#' @keywords internal
.lam_panel_ranking <- function(lz, espec, geo) {
  .lam_ranking_dibujo(lz, espec, geo$geo, if (is.finite(geo$pt)) geo$pt else 10)
}
