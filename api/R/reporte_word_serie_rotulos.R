# =============================================================================
# reporte_word_serie_rotulos.R — cifras de la serie temporal sin pisarse en el Word
# =============================================================================
#
# La serie temporal del recetario (graficador_serie_recetario.R) pone cada cifra encima o debajo de su punto con un
# `vjust` fijo por serie. En la lámina sobra alto; en los 2.6 in del Word, tres series que valen 74, 76 y 68 en el mismo
# periodo dejaban "76%" sobre "74%" y "76% 76%" pegados (recetario, Gráfico 130). Aquí, en cada periodo, las cifras se
# ordenan por su punto y se separan lo justo para no tocarse, conservando su lado (encima o debajo) cuando se puede.

#' Alto mínimo entre dos cifras de la serie en el Word, en pulgadas (una línea de 9 pt con aire)
#' @keywords internal
.WORD_SERIE_SEP_IN <- 0.16

#' ¿El ggplot es la serie temporal del recetario? (capa de texto con su lado por `vj` y datos por serie y periodo)
#' @keywords internal
.word_es_serie_recetario <- function(p) {
  if (!inherits(p, "ggplot") || !all(c(".serie", ".periodo") %in% names(p$data %||% list()))) return(FALSE)
  any(vapply(p$layers, function(l) inherits(l$geom, "GeomText") && "vjust" %in% names(l$mapping), logical(1)))
}

#' Separa las cifras de cada periodo de la serie temporal
#'
#' @param p ggplot de la serie (`.word_es_serie_recetario`).
#' @param alto_panel_in Alto del panel en el Word, en pulgadas.
#' @return El mismo ggplot con la capa de cifras en posiciones fijas (`vjust` 0.5), o `p` si no hay nada que mover.
#' @keywords internal
.word_serie_separar_cifras <- function(p, alto_panel_in = 1.7) {
  if (!.word_es_serie_recetario(p)) return(p)
  k <- which(vapply(p$layers, function(l) inherits(l$geom, "GeomText") && "vjust" %in% names(l$mapping), logical(1)))[1]
  b <- suppressWarnings(ggplot2::ggplot_build(p))
  d <- b$data[[k]]
  if (!nrow(d) || !all(c("x", "y", "label", "vjust") %in% names(d))) return(p)
  rango <- diff(b$layout$panel_params[[1]]$y.range)
  if (!is.finite(rango) || rango <= 0) return(p)
  u <- rango / alto_panel_in                       # unidades del eje por pulgada
  sep <- .WORD_SERIE_SEP_IN * u
  off <- 0.15 * u                                  # del punto al centro de su cifra: libra el marcador (0.06 in) y media línea
  d$yc <- d$y + ifelse(as.numeric(d$vjust) > 0.5, -off, off)
  per <- round(d$x)                                # el periodo: la serie corre su cifra unas décimas a un lado
  for (x0 in unique(per)) {
    i <- which(per == x0)
    if (length(i) < 2L) next
    # Las cifras quedan en el mismo orden vertical que sus puntos: con 75.7 encima de 74.3, "76%" no va debajo de "74%".
    yc <- sort(d$yc[i]); i <- i[order(d$y[i])]
    for (r in seq_len(20L)) {                      # empuja hacia afuera desde el centro hasta que nadie se toque
      mov <- FALSE
      for (j in seq_along(yc)[-1]) {
        falta <- sep - (yc[j] - yc[j - 1L])
        if (falta > 1e-9) { yc[j - 1L] <- yc[j - 1L] - falta / 2; yc[j] <- yc[j] + falta / 2; mov <- TRUE }
      }
      if (!mov) break
    }
    d$yc[i] <- yc
  }
  ly <- p$layers[[k]]
  ap <- ly$aes_params
  nueva <- ggplot2::layer(
    geom = ly$geom, stat = "identity", position = "identity", inherit.aes = FALSE, show.legend = FALSE,
    data = data.frame(x = d$x, y = d$yc, label = d$label, colour = d$colour, hjust = d$hjust %||% 0.5, stringsAsFactors = FALSE),
    mapping = ggplot2::aes(x = .data$x, y = .data$y, label = .data$label, colour = I(.data$colour), hjust = .data$hjust),
    params = c(ap[setdiff(names(ap), c("colour", "hjust", "vjust"))], list(vjust = 0.5))
  )
  p$layers[[k]] <- nueva
  p
}
