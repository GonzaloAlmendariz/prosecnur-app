# =============================================================================
# reporte_word_cuadrantes.R — la matriz de cuadrantes en el Word, con la geometría de la lámina 91
# =============================================================================
#
# Antes la matriz entraba al Word "en su marco": el ggplot del graficador con `hjust = -0.15` fijo, sin nombres de
# cuadrante y con los rótulos de los temas montados cuando dos puntos caen cerca (Gestión 1 sobre Gestión 5, Noveno
# ciclo sobre Octavo ciclo en el recetario). Aquí se dibuja en pulgadas con las mismas piezas que la lámina: nombres y
# rótulos de las líneas por `.lam_cuadrantes_cabecera()` y cada tema donde `.lam_cuadrantes_rotulos()` lo deja libre.
# La lista del cuadrante destacado es propia de la lámina; en el Word el cuadrante destacado conserva su fondo y su color.

#' Tamaño de la letra de la matriz en el Word, en puntos
#' @keywords internal
.WORD_CUADRANTES_PT <- list(tema = 9, nombre = 9.5, corte = 8, eje = 8, titulo_eje = 8.5)

#' Matriz de cuadrantes del Word: puntos, líneas de corte, nombres de cuadrante y rótulos sin pisarse
#'
#' @param e Espec "cuadrantes/1" (`graficar_matriz_cuadrantes()`).
#' @return ggplot en pulgadas (lienzo de `ancho_util` por el alto que pide), con atributo `alto`.
#' @keywords internal
.word_g_cuadrantes <- function(e) {
  n <- length(e$temas)
  if (!n || length(e$x) != n || length(e$y) != n) stop("matriz de cuadrantes sin temas o con medidas desparejas", call. = FALSE)
  fam <- .std_pt("fuente"); pt <- .WORD_CUADRANTES_PT
  W <- .std_word("pagina", "ancho_util")
  azul <- .std_color("azul"); coral <- .std_color("coral"); suave <- .std_color("texto_suave"); tenue <- .std_color("texto_tenue")
  xl <- 0.55; wl <- W - xl - 0.1; yt <- 0.62; hy <- 2.35
  H <- yt + hy + 0.92
  lx <- e$lim_x; ly <- e$lim_y
  px <- function(v) xl + wl * (v - lx[1]) / (lx[2] - lx[1]); py <- function(v) yt + hy * (ly[2] - v) / (ly[2] - ly[1])
  mm <- function(p) p / ggplot2::.pt
  txt <- function(g, x, y, s, size, col, hjust = 0.5, vjust = 0.5, bold = FALSE) {
    g + ggplot2::annotate("text", x = x, y = y, label = s, size = mm(size), colour = col, hjust = hjust, vjust = vjust,
                          fontface = if (bold) "bold" else "plain", family = fam, lineheight = 0.95)
  }

  g <- ggplot2::ggplot()
  if (!identical(e$destacado, "ninguno")) {
    q <- e$destacado; xc <- px(e$cx); yc <- py(e$cy)
    b <- switch(q, arriba_izq = c(xl, yt, xc, yc), arriba_der = c(xc, yt, xl + wl, yc),
                abajo_izq = c(xl, yc, xc, yt + hy), abajo_der = c(xc, yc, xl + wl, yt + hy))
    g <- g + ggplot2::annotate("rect", xmin = b[1], ymin = b[2], xmax = b[3], ymax = b[4], fill = .std_color("fondo_destacado"), colour = NA)
  }
  paso <- function(l) if (diff(l) <= 30) 5 else 10
  vx <- seq(lx[1], lx[2], paso(lx)); vy <- seq(ly[1], ly[2], paso(ly))
  g <- g + ggplot2::annotate("segment", x = px(vx), xend = px(vx), y = yt, yend = yt + hy, colour = .std_color("filete"), linewidth = 0.25) +
    ggplot2::annotate("segment", x = xl, xend = xl + wl, y = py(vy), yend = py(vy), colour = .std_color("filete"), linewidth = 0.25) +
    ggplot2::annotate("segment", x = px(e$cx), xend = px(e$cx), y = yt, yend = yt + hy, colour = .std_color("tenue"), linewidth = 0.55) +
    ggplot2::annotate("segment", x = xl, xend = xl + wl, y = py(e$cy), yend = py(e$cy), colour = .std_color("tenue"), linewidth = 0.55)
  g <- txt(g, px(vx), yt + hy + 0.1, .cuadrantes_fmt(vx, e$unidad_x), pt$eje, tenue, vjust = 1)
  g <- txt(g, xl - 0.08, py(vy), .cuadrantes_fmt(vy, e$unidad_y), pt$eje, tenue, hjust = 1)

  rot <- e$rotulo_linea %||% if (identical(e$linea, "valor")) "Corte" else "Promedio"
  cab <- .lam_cuadrantes_cabecera(e, px, py, xl, wl, yt, hy, rot)
  # `margen`: el de la caja de texto de la lámina (0.1 in). El rótulo de un tema se arrima a su punto, más chico en el Word.
  caja_txt <- function(g, b, s, size, col, bold = FALSE, align = "center", margen = 0.1) {
    hj <- switch(align %||% "center", left = 0, right = 1, 0.5)
    x <- switch(align %||% "center", left = b$l + margen, right = b$l + b$w - margen, b$l + b$w / 2)
    txt(g, x, b$t + b$h / 2, s, size, col, hjust = hj, bold = bold)
  }
  g <- caja_txt(g, cab$corte_x, sprintf("%s %s", rot, .cuadrantes_fmt(e$cx, e$unidad_x)), pt$corte, suave, align = cab$corte_x$align)
  g <- caja_txt(g, cab$corte_y, sprintf("%s %s", rot, .cuadrantes_fmt(e$cy, e$unidad_y)), pt$corte, suave, align = cab$corte_y$align)
  col_q <- function(q) if (identical(q, e$destacado)) coral else if (q == "arriba_der") azul else suave
  for (q in .CUADRANTES) {
    b <- cab$nombres[[q]]
    s <- as.character(e$nombres[[q]] %||% "")
    if (b$h > 0.3) s <- paste(strwrap(s, width = ceiling(nchar(s) / 2) + 2L), collapse = "\n")   # no cupo en una línea
    g <- caja_txt(g, b, s, pt$nombre, col_q(q), bold = TRUE)
  }
  g <- txt(g, xl + wl / 2, yt + hy + 0.86, e$eje_x %||% "", pt$titulo_eje, suave, vjust = 0, bold = TRUE)
  g <- txt(g, xl - 0.5, 0.02, e$eje_y %||% "", pt$titulo_eje, suave, hjust = 0, vjust = 1, bold = TRUE)

  obst <- lapply(cab[c("corte_x", "corte_y")], function(cc) c(cc$l, cc$t, cc$w, cc$h))
  ubic <- .lam_cuadrantes_rotulos(e, px, py, xl, wl, yt, hy, size = pt$tema, obstaculos = obst)
  dest <- e$cuadrante == e$destacado
  col <- ifelse(dest, coral, azul)
  for (u in ubic) if (!is.null(u$guia)) g <- g + ggplot2::annotate("segment", x = u$guia[1], y = u$guia[2], xend = u$guia[3], yend = u$guia[4], colour = tenue, linewidth = 0.3)
  g <- g + ggplot2::annotate("point", x = px(e$x), y = py(e$y), colour = col, size = 2.6)
  for (i in seq_len(n)) {
    u <- ubic[[i]]
    s <- e$temas[i]
    if (.lam_lineas_tinta(s, 2.4, pt$tema) > 1) s <- paste(strwrap(s, width = 30L), collapse = "\n")
    g <- caja_txt(g, u, s, pt$tema, col[i], bold = dest[i], align = u$align, margen = 0.03)
  }
  g <- g + ggplot2::scale_x_continuous(limits = c(0, W), expand = c(0, 0)) +
    ggplot2::scale_y_reverse(limits = c(H, 0), expand = c(0, 0)) +
    ggplot2::theme_void(base_family = fam) + ggplot2::theme(plot.margin = ggplot2::margin(0, 0, 0, 0))
  attr(g, "alto") <- H
  attr(g, "ancho") <- W
  g
}
