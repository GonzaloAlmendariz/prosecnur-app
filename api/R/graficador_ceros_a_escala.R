# =============================================================================
# graficador_ceros_a_escala.R: barras con su largo real cerca de cero
# =============================================================================
#
# El piso visual (`graficador_ceros_visibles.R`) da a lo que se rotula 0 % un
# largo mínimo, 0.5 % por defecto. Con cifras a un decimal eso deja una barra
# vacía (0 casos) más larga que la de un caso real: 1 de 617 es 0.16 % y se
# dibujaba más corta que el 0.0 % de al lado.
#
# Con `ceros_a_escala` el gráfico no inventa largo:
#   - 0 casos: sin barra; la cifra "0.0%" queda en el origen.
#   - con casos y por debajo de la resolución de la cifra (a un decimal, menos
#     de 0.05 %): su largo real y el rótulo "<0.1%", que dice que hay casos sin
#     escribir un cero que no es.
#   - el resto, su largo y su cifra de siempre.
# Es opcional: otras plantillas aprobadas no usan la notación "<".

#' Valores con casos que la cifra redondea a cero
#' @param valores Proporciones en escala 0-1.
#' @param decimales Resolución de la cifra rotulada.
#' @keywords internal
.barras_bajo_resolucion <- function(valores, decimales = 1) {
  v <- suppressWarnings(as.numeric(valores))
  out <- is.finite(v) & v > 0 & .pulso_round_half_up(v * 100, decimales) == 0
  out[is.na(out)] <- FALSE
  out
}

#' Rótulo de un valor con casos por debajo de la resolución: "<0.1%" a un decimal, "<1%" sin decimales
#' @keywords internal
.barras_rotulo_bajo_resolucion <- function(decimales = 1) {
  d <- suppressWarnings(as.integer(decimales)[1])
  if (!is.finite(d) || d < 0) d <- 1L
  paste0("<", .pulso_fmt_half_up(10^(-d), d), "%")
}
