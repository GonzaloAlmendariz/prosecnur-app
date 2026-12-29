# =============================================================================
# reporte_word_barras_cifra_riel.R — la cifra de una barra con riel que no cabe a su derecha entra a la barra
# =============================================================================
#
# CCSS Perfil 2026, Word v7.33 (Gráfico 21 "Mi madre" 96%, Gráfico 10 "Lima Metropolitana" 95%): con la pista gris hasta
# el 100% (el riel, lamina_barras_pista.R), la cifra de la barra que casi lo llenaba quedaba fuera del riel, y
# `.word_barras_escala()` estiraba el eje para alojarla: ese riel terminaba antes que los de los demás gráficos. Como en la
# lámina (B8, lamina_referencia_barra.R), si la cifra no cabe a la derecha de la barra DENTRO del riel, entra a la barra,
# alineada a su extremo, en texto claro con contraste (`.lam_cifra_dentro_color`). Desde el 29-12-2026
# la cifra va dentro siempre que entra, como en la lámina; con `formato_informe.cifra_barra = "fuera"` vuelve la regla anterior.

#' ¿Qué cifras de una figura de barras con riel van dentro de su barra?
#'
#' Con el eje al 100% (el riel), la cifra mide su tinta en pulgadas y se pasa a unidades del eje con la misma conversión
#' que `.word_barras_escala()`. Va dentro si la barra es más larga que la cifra; con las cifras afuera, solo si además `p + 0.015·100 + ancho > 100`.
#' @param p Porcentajes de las barras. @param cifras Textos de las cifras. @param col_in Columna de rótulos (pulgadas).
#' @return Lógico, una entrada por barra.
#' @keywords internal
.word_barras_cifra_dentro <- function(p, cifras, col_in, pt = 9, aire_in = 0.06) {
  W <- .std_word("pagina", "ancho_util")
  B <- (W - 0.3 - col_in) * W / (W - 0.3)                  # pulgadas del tramo [0, 100] del eje
  p <- ifelse(is.finite(p), p, 0)
  w <- vapply(as.character(cifras), function(x) if (is.na(x) || !nzchar(x)) 0 else .word_texto_in(x, pt), 0, USE.NAMES = FALSE) + aire_in
  w_eje <- w * 100 / B
  (.lam_cifra_va_dentro() | p + 1.5 + w_eje > 100) & (p >= w_eje + 1.5)
}

#' Posición, alineación y color de la cifra de cada barra del Word (fuera, tras la barra; o dentro, en su extremo)
#' @param dentro Lógico de `.word_barras_cifra_dentro()`. @param fill Relleno de cada barra. @param esc Fin del eje.
#' @keywords internal
.word_barras_cifra_pos <- function(p, dentro, fill, color_fuera, esc) {
  data.frame(x = ifelse(dentro, p - esc * 0.015, p + esc * 0.015), hjust = ifelse(dentro, 1, 0),
             colour = ifelse(dentro, vapply(fill, .lam_cifra_dentro_color, ""), color_fuera), stringsAsFactors = FALSE)
}
