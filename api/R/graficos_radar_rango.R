# El eje del radar se ajusta a los datos (Gonzalo, 2026-12-20, prueba con Acreditación): con un eje de 20 a 100 y
# valores entre 34 y 75 % todas las líneas quedaban encimadas en el centro y "no permite ver diferencias".
#
# El piso es la decena bajo el mínimo menos tres puntos (la regla del recetario, ADR 0092, que antes sólo valía con
# todos los valores sobre 50 %) y el techo, la decena sobre el máximo más tres puntos. Si los datos ocupan más de 60
# puntos, el eje va de 0 a 100 como siempre: ahí el recorte no aclara nada. Con datos apretados (menos de 20 puntos entre
# el mínimo y el máximo, como 73 a 79 %) el eje va de cinco en cinco con dos puntos de aire: de 70 a 85, no de 70 a 90.

#' Límites radiales (0 a 1) ajustados a los datos
#' @param valores Valores del radar (0 a 1).
#' @param previo Límites de la regla anterior, que se conservan si los datos ocupan casi todo el eje.
#' @keywords internal
.radar_limites_a_los_datos <- function(valores, previo = c(0, 1)) {
  v <- suppressWarnings(as.numeric(valores)); v <- v[is.finite(v)]
  if (!length(v)) return(previo)
  apretado <- max(v) - min(v) < 0.2
  paso <- if (apretado) 20 else 10; aire <- if (apretado) 0.02 else 0.03
  lo <- max(0, floor(round((min(v) - aire) * paso, 6)) / paso)
  hi <- min(1, ceiling(round((max(v) + aire) * paso, 6)) / paso)
  if (hi - lo > 0.6 + 1e-9 || hi <= lo) return(previo)
  c(lo, hi)
}
