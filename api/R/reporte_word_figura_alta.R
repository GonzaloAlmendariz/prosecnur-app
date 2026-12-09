# reporte_word_figura_alta.R — una figura del Word que no cabe en la página se achica entera.
#
# Hallazgo del hilo de robustez (2026-12-09): un gráfico de barras de 40 respuestas con rótulo largo pedía una figura más
# alta que la página. Word la cortaba: se perdían las respuestas del final, la leyenda y la base, y el título quedaba solo
# en la página anterior. La figura se dibuja con el alto que pide su diseño y se inserta reducida en la misma proporción
# para que quepa con su título y su base; si la reducción deja la letra muy chica, se avisa.

#' Alto máximo de una figura del Word, en pulgadas: la página útil menos el título de la figura y la base
#' @keywords internal
.word_figura_alto_max <- function(lineas_titulo = 2L) {
  pg <- function(k) .std_valor("word", "pagina", k)
  util <- pg("alto") - pg("margen_sup") - pg("margen_inf")
  titulo <- max(1L, as.integer(lineas_titulo)) * 10.5 * 1.25 / 72
  # Aire del rótulo (antes y después), la base y su espacio, y el título de sección que puede ir encima.
  max(3, util - titulo - 1.1)
}

#' Tamaño con que se inserta la figura: el mismo si cabe; si no, reducido en proporción
#' @return `list(w, h, factor)`.
#' @keywords internal
.word_figura_encajar <- function(w, h, alto_max) {
  if (!is.finite(h) || h <= alto_max) return(list(w = w, h = h, factor = 1))
  f <- alto_max / h
  list(w = w * f, h = alto_max, factor = f)
}
