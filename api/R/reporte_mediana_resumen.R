#' Mediana de los resúmenes numéricos de Analítica
#'
#' Sin ponderación es la mediana usual: con un número par de casos, el promedio
#' de los dos valores centrales (1, 2, 3, 4 da 2.5), igual que Gráficos. Con una
#' base ponderada sigue el cuantil ponderado `wq(0.5)` de la tabla, sin cambios,
#' aunque el grupo de un cruce tenga todos sus pesos iguales o iguales a 1: se
#' decide por la base, no por el grupo. Decisión de Gonzalo, 2026-12-08.
#' @noRd
.resumen_mediana <- function(x, ponderado, wq) {
  if (isTRUE(ponderado)) wq(0.5) else stats::median(x)
}

#' ¿La base está ponderada? Sin columna `peso`, `.peso_vec` y `get_pesos` dan
#' todos 1. Se mira el vector de la base entera, antes de filtrar el grupo.
#' @noRd
.resumen_base_ponderada <- function(w) {
  w <- suppressWarnings(as.numeric(w))
  w <- w[is.finite(w) & w > 0]
  length(w) > 0L && any(w != 1)
}
