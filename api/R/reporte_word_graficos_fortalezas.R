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

#' Gráficos por público y por opción en el Word: la misma geometría de la lámina, con el alto que piden sus filas
#' @keywords internal
.word_g_gn <- function(e) {
  ancho <- .std_word("pagina", "ancho_util"); nf <- nrow(e$filas)
  tabla <- identical(e$tipo, "gn_tabla"); renglones <- if (!tabla && any(is.finite(e$filas$n))) 0.62 else if (tabla) 0.36 else 0.42
  G <- .gn_geo(e, ancho, 7)
  # La página tiene alto de sobra: la fila crece hasta que las cifras que no caben en su tramo entran sobre la barra.
  if (!tabla && isTRUE(.gn_grosor(e, renglones, G$wp - G$w_cif)$omite)) renglones <- .GN_FILA_CON_CIFRA_ENCIMA
  fijo <- G$h_enc + G$h_ley + (if (tabla) G$hueco else G$hueco * if (G$con_sec) max(e$filas$seccion) - 1L else sum(e$filas$separada))
  .word_g_marco(.gn_ggplot(e), alto = min(7, fijo + nf * max(renglones, G$minima) + 0.1))
}
