# =============================================================================
# reporte_word_graficos_fortalezas.R — Fortalezas y alertas en el Word (P39)
# =============================================================================
#
# El Word dibujaba el ggplot de la lámina (12.3 in) en los 6.3 in de la página, con los rótulos partidos para 2.3 in:
# a la izquierda del cero no cabían y se cortaban ("rrolla la competencia"). El renderer vuelve a armar el dibujo desde la
# espec con el ancho de la página, y el resto lo pone el marco del Word (sin título ni pie, que da el documento).

#' Fortalezas y alertas del Word desde su espec
#' @keywords internal
.word_g_fortalezas <- function(e) {
  ancho <- .std_word("pagina", "ancho_util")
  filas <- max(vapply(e$columnas, function(cl) length(cl$rotulos), integer(1)), 1L)
  .word_g_marco(.gg_fortalezas(e, ancho_in = ancho), alto = min(4.6, 0.9 + 0.55 * filas))
}
