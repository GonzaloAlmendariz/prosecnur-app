# El eje del radar se ajusta a los datos (Gonzalo, 2026-12-20, prueba con Acreditación): con un eje de 20 a 100 y
# valores entre 34 y 75 % todas las líneas quedaban encimadas en el centro y "no permite ver diferencias".
#
# El piso es la decena bajo el mínimo menos tres puntos (la regla del recetario, ADR 0092, que antes sólo valía con
# todos los valores sobre 50 %) y el techo, la decena sobre el máximo más tres puntos. Si los datos ocupan más de 60
# puntos, el eje va de 0 a 100 como siempre: ahí el recorte no aclara nada.

#' Límites radiales (0 a 1) ajustados a los datos
#' @param valores Valores del radar (0 a 1).
#' @param previo Límites de la regla anterior, que se conservan si los datos ocupan casi todo el eje.
#' @keywords internal
.radar_limites_a_los_datos <- function(valores, previo = c(0, 1)) {
  v <- suppressWarnings(as.numeric(valores)); v <- v[is.finite(v)]
  if (!length(v)) return(previo)
  lo <- max(0, floor(round((min(v) - 0.03) * 10, 6)) / 10)
  hi <- min(1, ceiling(round((max(v) + 0.03) * 10, 6)) / 10)
  if (hi - lo > 0.6 + 1e-9 || hi <= lo) return(previo)
  c(lo, hi)
}
