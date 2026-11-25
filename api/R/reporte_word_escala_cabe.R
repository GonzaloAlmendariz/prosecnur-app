# =============================================================================
# reporte_word_escala_cabe.R — qué cifras van dentro de su segmento en la escala apilada del Word
# =============================================================================
#
# La regla era sólo de porcentaje: desde el 7 % la cifra va dentro. Con rótulos de fila largos (una batería de
# afirmaciones) la barra mide poco más de dos pulgadas, un segmento del 10 % mide menos que el texto "10%" y dos
# cifras de segmentos contiguos salían pegadas ("12%10%", "10%10%": Gráfico 51 de CCSS Perfil 2026-II). En el PPT no
# pasa porque la barra es más ancha. Aquí la cifra va dentro si el segmento llega al 7 % y además el texto cabe en su
# ancho real, medido en pulgadas con la métrica de la figura. La que no cabe va encima con su guía, como las chicas:
# ninguna cifra se oculta.

#' Aire, en pulgadas, que la cifra necesita entre su tinta y los bordes de su segmento (los dos lados sumados)
#' @keywords internal
.WORD_ESCALA_CABE_AIRE_IN <- 0.04

#' Margen izquierdo y derecho de la figura, en puntos: lo que separa el eje del borde del PNG
#' @keywords internal
.WORD_ESCALA_MARGEN_LATERAL_PT <- 6

#' Unidades del eje por pulgada de la figura ya dibujada: el eje ocupa el ancho de página menos los dos márgenes
#'
#' Es la medida real del PNG (comprobada contra el Gráfico 51: 688 px de barra a 300 ppp). La de `.word_xmin()`, que
#' descuenta 0.3 in, reserva la columna de rótulos y deja la barra un 2 % más corta de lo que sale.
#' @keywords internal
.word_escala_unidades_por_in <- function(xmin, xmax) {
  (xmax - xmin) / (.std_word("pagina", "ancho_util") - 2 * .WORD_ESCALA_MARGEN_LATERAL_PT / 72)
}

#' ¿La cifra va dentro de su segmento? Matriz lógica, una celda por segmento
#'
#' El ancho del texto se mide a 12 pt y se escala: el dispositivo con que mide `.word_texto_in()` redondea el cuerpo al
#' punto entero (8.55 pt pasa a 9) y daba la cifra un 5 % más ancha de lo que se dibuja.
#' @param p Anchos de los segmentos en unidades del eje (0 a 100), fila por categoría del eje.
#' @param cifras Textos de las cifras, con la misma forma que `p`.
#' @param k_in Unidades del eje por pulgada de figura (`.word_escala_unidades_por_in()`).
#' @param pt Puntos con que se escribe la cifra dentro del segmento.
#' @keywords internal
.word_escala_cabe <- function(p, cifras, k_in, pt, aire_in = .WORD_ESCALA_CABE_AIRE_IN) {
  p <- as.matrix(p); txt <- as.character(as.matrix(cifras))
  con_texto <- !is.na(txt) & nzchar(txt)
  unicos <- unique(txt[con_texto])
  ancho_de <- stats::setNames(vapply(unicos, function(x) .word_texto_in(x, 12) * pt / 12, 0), unicos)
  ancho <- matrix(0, nrow(p), ncol(p)); ancho[con_texto] <- ancho_de[txt[con_texto]]
  p >= .WORD_ESCALA_CABE_PCT & p / k_in >= ancho + aire_in
}
