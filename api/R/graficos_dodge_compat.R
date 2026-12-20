# graficos_dodge_compat.R — `position_dodge(reverse = )` existe solo desde ggplot2 3.5.2. Con una versión anterior la
# llamada fallaba con "unused argument" y la lámina de barras agrupadas salía en "Sin datos" (Acredita, Prioridades de
# mejora, render en una instalación con ggplot2 3.4.4). Sin invertir no hace falta el argumento; para invertir con una
# versión anterior se usa position_dodge2, que lo admite desde 3.0.

#' position_dodge con `reverse` solo cuando la versión instalada de ggplot2 lo admite
#' @keywords internal
.pos_dodge <- function(width, reverse = FALSE) {
  if ("reverse" %in% names(formals(ggplot2::position_dodge))) return(ggplot2::position_dodge(width = width, reverse = isTRUE(reverse)))
  if (!isTRUE(reverse)) return(ggplot2::position_dodge(width = width))
  ggplot2::position_dodge2(width = width, reverse = TRUE, padding = 0)
}
