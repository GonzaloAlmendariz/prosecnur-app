#' Mediana de los resúmenes numéricos de Analítica
#'
#' Sin ponderación (todos los pesos valen 1, lo que da `.peso_vec` sin columna
#' `peso`) es la mediana usual: con un número
#' par de casos, el promedio de los dos valores centrales (1, 2, 3, 4 da 2.5),
#' igual que Gráficos. Con una base ponderada, aunque el peso sea constante
#' dentro de un grupo del cruce, sigue el cuantil ponderado `wq(0.5)`
#' de la tabla, sin cambios. Decisión de Gonzalo, 2026-12-08.
#' @noRd
.resumen_mediana <- function(x, w, wq) {
  if (all(w == 1)) stats::median(x) else wq(0.5)
}
