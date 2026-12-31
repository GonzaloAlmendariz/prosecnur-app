# =============================================================================
# lamina_panel_circular_reparto.R: el alto de dos filas de paneles cuando una torta o una dona queda chica
# =============================================================================
#
# En las láminas de tres y cuatro gráficos las filas de paneles traen un alto fijo. La torta de la fila más baja salía con
# un radio de 0.3 in y, sin lugar para sus cifras, el porcentaje volvía a la leyenda (galería, 2026-12-23; Gonzalo: "los
# porcentajes tienen que ser más grandes y en la leyenda que vaya la categoría, no el porcentaje"). Mientras tanto la franja
# bajo el título quedaba libre y la fila de abajo tenía de sobra. Aquí las filas toman ese alto y lo reparten para que la
# figura más chica sea lo mayor posible, sin que otro panel cambie de forma ni adelgace sus barras.

.LAM_CIRCULAR_CHICA <- 1.8   # diámetro (in) bajo el cual se busca más alto
.LAM_CIRCULAR_GANA <- 0.1    # lo mínimo que debe crecer la figura más chica para mover las filas (in)

#' Las dos filas de paneles de una lámina mixta, o `NULL` si no son dos o la geometría es de receta
#'
#' Un panel que ocupa las dos filas (el alto de "uno y dos") no es de ninguna: no se mueve.
#' @keywords internal
.lam_mixta_filas <- function(geo) {
  P <- geo$paneles
  if (length(P) < 3L || length(P) > 4L || !is.null(geo$cifras) || !all(vapply(P, function(p) is.null(p$receta), TRUE))) return(NULL)
  y <- vapply(P, `[[`, 0, "y"); fin <- y + vapply(P, `[[`, 0, "h"); y2 <- max(y)
  abajo <- which(abs(y - y2) < 0.02); arriba <- which(fin <= y2 + 0.05)
  if (!length(arriba) || diff(range(y[arriba])) > 0.02 || diff(range(fin[arriba])) > 0.02 || diff(range(fin[abajo])) > 0.02) return(NULL)
  list(arriba = arriba, abajo = abajo, h1 = fin[arriba[1]] - y[arriba[1]], h2 = fin[abajo[1]] - y2, y2 = y2, fin1 = fin[arriba[1]])
}

#' Mueve el límite entre las dos filas `d` pulgadas hacia abajo, con sus filetes
#' @keywords internal
.lam_mixta_filas_mover <- function(geo, filas, d) {
  geo$paneles <- lapply(seq_along(geo$paneles), function(k) {
    p <- geo$paneles[[k]]
    if (k %in% filas$arriba) p$h <- p$h + d else if (k %in% filas$abajo) { p$y <- p$y + d; p$h <- p$h - d }
    p
  })
  geo$filetes <- lapply(geo$filetes, function(f) {
    if (identical(f$tipo, "v")) {
      if (abs(f$y1 - filas$fin1) < 0.05) f$y1 <- f$y1 + d
      if (abs(f$y0 - filas$y2) < 0.05) f$y0 <- f$y0 + d
    } else if (f$y > filas$fin1 - 0.2 && f$y < filas$y2 + 0.05) f$y <- f$y + d
    f
  })
  geo
}

#' El reparto de alto que agranda la torta o la dona más chica de la lámina
#'
#' @param geo,geos Geometría de la lámina y la de cada panel. @param medir Función `(geo)` que da la de cada panel.
#' @return `list(geo, geos)`: las de entrada si no hay figura chica o ninguna mejora.
#' @keywords internal
.lam_panel_circular_repartir <- function(geo, geos, medir, titulo = NULL, sub = NULL) {
  igual <- list(geo = geo, geos = geos)
  circ <- which(vapply(geos, function(x) identical(x$tipo, "circular"), TRUE))
  nota <- function(gs) c(sum(vapply(gs[circ], function(x) !isTRUE(x$cifras_en_leyenda), TRUE)), min(vapply(gs[circ], function(x) x$d, 0)))
  if (!length(circ) || is.null(.lam_mixta_filas(geo))) return(igual)
  hoy <- nota(geos)
  if (hoy[1] == length(circ) && hoy[2] >= .LAM_CIRCULAR_CHICA) return(igual)
  sirve <- function(gs) all(vapply(seq_along(gs), function(k) {
    a <- geos[[k]]; b <- gs[[k]]
    isTRUE(b$cabe) && identical(b$tipo, a$tipo) && (is.null(a$g) || is.null(b$g) || b$g >= a$g - 0.005)
  }, TRUE))
  base <- .lam_perfil_estirar(geo, titulo, sub); filas <- .lam_mixta_filas(base); total <- filas$h1 + filas$h2
  mejor <- igual; valor <- hoy + c(0, .LAM_CIRCULAR_GANA)
  for (h1 in unique(c(filas$h1, total * seq(0.32, 0.68, by = 0.04)))) {
    g <- .lam_mixta_filas_mover(base, filas, h1 - filas$h1); gs <- medir(g)
    if (!sirve(gs)) next
    v <- nota(gs)
    if (v[1] > valor[1] || (v[1] == valor[1] && v[2] > valor[2] + 1e-6)) { mejor <- list(geo = g, geos = gs); valor <- v }
  }
  mejor
}
