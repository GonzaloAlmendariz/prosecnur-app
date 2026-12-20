# Leyenda de la serie temporal con nombres largos (auditoría de desbordes, 2026-12-19).
#
# Con tres series de nombre largo ("Elaboración e interpretación de estados financieros consolidados") la leyenda de la
# serie del recetario iba en una sola fila y salía por los dos bordes de la lámina. Arriba o abajo, la leyenda se reparte
# en filas y cada nombre se parte en líneas; a la izquierda ya va en columna.

#' Caracteres por línea de cada nombre en la leyenda
#' @keywords internal
.graficador_serie_ancho_leyenda <- function(series) {
  if (length(series) <= 2L) 60L else 45L
}

#' Filas de la leyenda de la serie: una si los nombres caben (unos 110 caracteres en el ancho de la lámina)
#' @param series Nombres de las series.
#' @param posicion `abajo`, `arriba`, `derecha`, `izquierda` o `ninguna`.
#' @keywords internal
.graficador_serie_filas_leyenda <- function(series, posicion = "abajo") {
  n <- length(series)
  if (!n || !posicion %in% c("abajo", "arriba")) return(NULL)
  ancho <- pmin(nchar(series), .graficador_serie_ancho_leyenda(series)) + 6L
  if (sum(ancho) <= 110L) return(1L)
  por_fila <- max(1L, floor(110 / max(ancho)))
  as.integer(ceiling(n / por_fila))
}
