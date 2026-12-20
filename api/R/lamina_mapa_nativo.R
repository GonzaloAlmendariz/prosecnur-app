# =============================================================================
# lamina_mapa_nativo.R — el dibujo del mapa en piezas nativas de PowerPoint
# =============================================================================
#
# Pedido de Gonzalo (2026-12-20): todos los gráficos del PPT con piezas nativas. Los mapas de la lámina (cobertura,
# resultado y distribución) se componían con ggplot y entraban por `rvg::dml`: cada distrito, cada guía y cada rótulo
# como forma suelta (tx1, pg2...) sin nombre del motor. El dibujo del mapa ya está resuelto en su ggplot (proyección,
# colores por clase, bordes, rayado, guías y rótulos sin choques), así que aquí no se recalcula: se toman las capas ya
# construidas (`ggplot2::ggplot_build`) y cada una se escribe con las piezas del lienzo (lamina_piezas.R):
#
#   polígono   un área (distrito, país vecino, zona): forma libre (custGeom) con su relleno y su borde, recortada al marco.
#   trazo      una guía, una raya del rayado o un segmento: forma libre abierta con su línea.
#   rectángulo el mar o un recuadro.  punto: círculo con borde.  texto: cuadro de una línea anclado como en ggplot.
#
# Las coordenadas del panel son lineales (coord_fixed o coord_quickmap con límites y sin expansión): el rango del panel
# va al rectángulo de la lámina. Una capa de otra geometría deja el mapa en su dibujo anterior (`NULL`).

.LAM_MAPA_GEOMS <- c("GeomRect", "GeomPolygon", "GeomPath", "GeomLine", "GeomSegment", "GeomPoint", "GeomText")

#' Coloca el mapa de un ggplot en la lámina: en piezas nativas si todas sus capas se pueden escribir así
#' @param g El ggplot del mapa. @param x,y,w,h Rectángulo de la lámina (in) donde va el panel entero.
#' @param nombre Nombre del grupo en la lámina.
#' @keywords internal
.lam_mapa_colocar <- function(doc, g, x, y, w, h, nombre = "prosecnur:grafico:mapa") {
  lz <- tryCatch(.lam_gg_a_piezas(g, x, y, w, h), error = function(e) NULL)
  if (!is.null(lz) && length(lz$formas)) return(.lam_agrupar(doc, lz, nombre = nombre))
  officer::ph_with(doc, rvg::dml(ggobj = g, bg = "transparent", fonts = list(sans = .std_pt("fuente"))),
                   location = officer::ph_location(left = x, top = y, width = w, height = h, newlabel = nombre))
}

#' Las capas de un ggplot de mapa como piezas del lienzo
#' @return Un lienzo, o `NULL` si alguna capa no es de las geometrías que se escriben en nativo.
#' @keywords internal
.lam_gg_a_piezas <- function(g, x, y, w, h) {
  b <- ggplot2::ggplot_build(g)
  pp <- b$layout$panel_params[[1]]
  xr <- pp$x.range %||% pp$x$continuous_range; yr <- pp$y.range %||% pp$y$continuous_range
  if (length(xr) != 2L || length(yr) != 2L || !all(is.finite(c(xr, yr))) || diff(xr) <= 0 || diff(yr) <= 0) return(NULL)
  clases <- vapply(b$plot$layers, function(l) class(l$geom)[1], "")
  if (!all(clases %in% .LAM_MAPA_GEOMS)) return(NULL)
  X <- function(v) x + (v - xr[1]) / diff(xr) * w
  Y <- function(v) y + (yr[2] - v) / diff(yr) * h
  marco <- c(xr[1], xr[2], yr[1], yr[2])
  lz <- .lam_lienzo()
  for (k in seq_along(b$data)) {
    d <- b$data[[k]]; if (!NROW(d)) next
    switch(clases[k],
      GeomRect = for (i in seq_len(nrow(d))) {
        x0 <- max(d$xmin[i], xr[1]); x1 <- min(d$xmax[i], xr[2]); y0 <- max(d$ymin[i], yr[1]); y1 <- min(d$ymax[i], yr[2])
        if (x1 > x0 && y1 > y0) .lam_mapa_forma(lz, X(c(x0, x1, x1, x0)), Y(c(y0, y0, y1, y1)), d$fill[i], d$colour[i], d$linewidth[i] %||% 0,
                                                 d$alpha[i] %||% NA, cerrada = TRUE, nombre = "mapa:fondo")
      },
      GeomPolygon = for (gr in split(seq_len(nrow(d)), d$group)) {
        r <- .lam_recortar_poligono(d$x[gr], d$y[gr], marco)
        if (length(r$x) >= 3L) .lam_mapa_forma(lz, X(r$x), Y(r$y), d$fill[gr[1]], d$colour[gr[1]], d$linewidth[gr[1]], d$alpha[gr[1]],
                                               cerrada = TRUE, nombre = "mapa:area")
      },
      GeomPath = , GeomLine = for (gr in split(seq_len(nrow(d)), d$group)) {
        for (tr in .lam_recortar_trazo(d$x[gr], d$y[gr], marco)) {
          .lam_mapa_forma(lz, X(tr$x), Y(tr$y), NA, d$colour[gr[1]], d$linewidth[gr[1]], d$alpha[gr[1]], cerrada = FALSE, nombre = "mapa:trazo")
        }
      },
      GeomSegment = for (i in seq_len(nrow(d))) {
        for (tr in .lam_recortar_trazo(c(d$x[i], d$xend[i]), c(d$y[i], d$yend[i]), marco)) {
          .lam_mapa_forma(lz, X(tr$x), Y(tr$y), NA, d$colour[i], d$linewidth[i], d$alpha[i], cerrada = FALSE, nombre = "mapa:trazo")
        }
      },
      GeomPoint = for (i in seq_len(nrow(d))) {
        if (d$x[i] < xr[1] || d$x[i] > xr[2] || d$y[i] < yr[1] || d$y[i] > yr[2]) next
        trazo <- (d$stroke[i] %||% 0.5) * ggplot2::.stroke / 2
        r_in <- ((d$size[i] %||% 1.5) * ggplot2::.pt + trazo) / 2 / 72
        con_borde <- (d$shape[i] %||% 19) %in% 21:25
        relleno <- if (con_borde) d$fill[i] else d$colour[i]
        if (is.na(relleno)) next
        .lam_ln_circulo(lz, X(d$x[i]), Y(d$y[i]), r_in, relleno, borde = if (con_borde && !is.na(d$colour[i])) d$colour[i],
                        pt = max(0.25, trazo * 0.75), nombre = "mapa:punto")
      },
      GeomText = for (i in seq_len(nrow(d))) {
        if (d$x[i] < xr[1] || d$x[i] > xr[2] || d$y[i] < yr[1] || d$y[i] > yr[2]) next
        .lam_mapa_texto(lz, as.character(d$label[i]), X(d$x[i]), Y(d$y[i]), (d$size[i] %||% 3.88) * ggplot2::.pt, d$colour[i],
                        .lam_ajuste_num(d$hjust[i], 0.5), .lam_ajuste_num(d$vjust[i], 0.5), d$fontface[i] %||% 1)
      })
  }
  lz
}

#' hjust / vjust de ggplot a número (acepta "left", "center", "right", "top", "bottom", "middle")
#' @keywords internal
.lam_ajuste_num <- function(v, def = 0.5) {
  if (is.null(v) || !length(v) || is.na(v)) return(def)
  if (is.numeric(v)) return(v)
  c(left = 0, center = 0.5, middle = 0.5, right = 1, bottom = 0, top = 1, inward = 0.5, outward = 0.5)[[as.character(v)]] %||% def
}

#' Forma libre (cerrada o abierta) con relleno y línea, en pulgadas de la lámina
#' @param linewidth Grosor de ggplot (mm). @keywords internal
.lam_mapa_forma <- function(lz, xs, ys, fill, colour, linewidth, alpha = NA, cerrada = TRUE, nombre = "mapa:area") {
  l <- min(xs); t <- min(ys); w <- max(xs) - l; h <- max(ys) - t
  if (!is.finite(w) || !is.finite(h) || (w <= 0 && h <= 0)) return(invisible(lz))
  w <- max(w, 1e-4); h <- max(h, 1e-4)
  W <- round(w * .EMU); H <- round(h * .EMU)
  pts <- sprintf('<a:pt x="%.0f" y="%.0f"/>', round((xs - l) * .EMU), round((ys - t) * .EMU))
  camino <- paste0('<a:moveTo>', pts[1], '</a:moveTo>', paste0('<a:lnTo>', pts[-1], '</a:lnTo>', collapse = ""), if (cerrada) '<a:close/>' else '')
  alfa <- if (is.na(alpha %||% NA)) 1 else alpha
  relleno <- if (cerrada && !is.na(fill %||% NA) && !identical(fill, "transparent")) .lam_ln_relleno(fill, alfa) else '<a:noFill/>'
  pt <- (linewidth %||% 0) * ggplot2::.pt
  linea <- if (is.na(colour %||% NA) || pt <= 0) '<a:ln><a:noFill/></a:ln>' else paste0(
    '<a:ln w="', as.integer(round(pt * 12700)), '" cap="rnd"><a:solidFill><a:srgbClr val="', .lam_hex(colour), '"/></a:solidFill><a:round/></a:ln>')
  xml <- paste0(
    '<p:sp><p:nvSpPr><p:cNvPr id="0" name="', .lam_xml_esc(nombre), '"/><p:cNvSpPr/><p:nvPr/></p:nvSpPr>',
    '<p:spPr>', .lam_xfrm(l, t, w, h),
    '<a:custGeom><a:avLst/><a:gdLst/><a:ahLst/><a:cxnLst/><a:rect l="0" t="0" r="r" b="b"/>',
    sprintf('<a:pathLst><a:path w="%.0f" h="%.0f"%s>', W, H, if (cerrada) '' else ' fill="none"'), camino, '</a:path></a:pathLst></a:custGeom>',
    relleno, linea, '</p:spPr>',
    '<p:txBody><a:bodyPr/><a:lstStyle/><a:p><a:endParaRPr/></a:p></p:txBody></p:sp>')
  .lam_registrar(lz, xml, l, t, w, h)
}

#' Rótulo del mapa: un cuadro de una línea anclado en (x, y) como ggplot (`hjust`, `vjust`), sin márgenes internos
#' @param face 1 normal, 2 negrita, 3 cursiva, 4 negrita cursiva. @keywords internal
.lam_mapa_texto <- function(lz, s, x, y, size, color, hjust = 0.5, vjust = 0.5, face = 1) {
  if (!nzchar(trimws(s %||% ""))) return(invisible(lz))
  face <- suppressWarnings(as.integer(face)); if (is.na(face)) face <- 1L
  bold <- face %in% c(2L, 4L); italic <- face %in% c(3L, 4L)
  lineas <- strsplit(s, "\n", fixed = TRUE)[[1]]
  wt <- max(.lam_ancho_tinta(lineas, size, bold)) + 0.02; ht <- length(lineas) * size * 1.2 / 72
  # `.lam_txt` deja 0.1 in de margen a los lados y 0.05 arriba y abajo: la caja crece eso para que la tinta caiga en su ancla.
  l <- x - hjust * wt; t <- y - (1 - vjust) * ht
  al <- if (hjust <= 0.25) "left" else if (hjust >= 0.75) "right" else "center"
  .lam_txt(lz, s, l - 0.1, t - 0.05, wt + 0.2, ht + 0.1, size, color, bold = bold, align = al, nombre = "mapa:rotulo", una_linea = TRUE)
  if (italic) { k <- length(lz$formas); lz$formas[[k]] <- gsub(' i="0"', ' i="1"', lz$formas[[k]], fixed = TRUE) }
  invisible(lz)
}

#' Recorta un polígono al marco del panel (Sutherland-Hodgman sobre los cuatro lados)
#' @param marco `c(xmin, xmax, ymin, ymax)`. @keywords internal
.lam_recortar_poligono <- function(xs, ys, marco) {
  ok <- is.finite(xs) & is.finite(ys); xs <- xs[ok]; ys <- ys[ok]
  if (all(xs >= marco[1] & xs <= marco[2] & ys >= marco[3] & ys <= marco[4])) return(list(x = xs, y = ys))
  lados <- list(function(p) p[1] >= marco[1], function(p) p[1] <= marco[2], function(p) p[2] >= marco[3], function(p) p[2] <= marco[4])
  corte <- list(function(a, b) { t <- (marco[1] - a[1]) / (b[1] - a[1]); a + t * (b - a) }, function(a, b) { t <- (marco[2] - a[1]) / (b[1] - a[1]); a + t * (b - a) },
                function(a, b) { t <- (marco[3] - a[2]) / (b[2] - a[2]); a + t * (b - a) }, function(a, b) { t <- (marco[4] - a[2]) / (b[2] - a[2]); a + t * (b - a) })
  P <- cbind(xs, ys)
  for (s in 1:4) {
    if (!nrow(P)) break
    dentro <- lados[[s]]; Q <- matrix(numeric(0), ncol = 2); n <- nrow(P)
    for (i in seq_len(n)) {
      a <- P[if (i == 1L) n else i - 1L, ]; b <- P[i, ]
      if (dentro(b)) { if (!dentro(a)) Q <- rbind(Q, corte[[s]](a, b)); Q <- rbind(Q, b) }
      else if (dentro(a)) Q <- rbind(Q, corte[[s]](a, b))
    }
    P <- Q
  }
  list(x = unname(P[, 1]), y = unname(P[, 2]))
}

#' Recorta un trazo al marco: los tramos de puntos consecutivos dentro del marco
#' @return Lista de tramos `list(x, y)` con dos puntos o más. @keywords internal
.lam_recortar_trazo <- function(xs, ys, marco) {
  dentro <- is.finite(xs) & is.finite(ys) & xs >= marco[1] - 1e-9 & xs <= marco[2] + 1e-9 & ys >= marco[3] - 1e-9 & ys <= marco[4] + 1e-9
  r <- rle(dentro); fin <- cumsum(r$lengths); ini <- fin - r$lengths + 1L
  tramos <- list()
  for (k in which(r$values)) if (r$lengths[k] >= 2L) tramos[[length(tramos) + 1L]] <- list(x = xs[ini[k]:fin[k]], y = ys[ini[k]:fin[k]])
  tramos
}
