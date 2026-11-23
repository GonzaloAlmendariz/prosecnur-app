# graficos_estadisticos_ponderados.R: media, cuantiles y prueba t de las láminas numéricas cuando la base tiene peso
#
# Revisión de paridad del 2026-11-22. Las láminas de media y rango, diagrama de caja y gráfico numérico calculaban sus
# estadísticos sin peso mientras Analítica y el tablero publicaban los ponderados. Con peso, la definición es la del
# resumen numérico de Analítica (`.resumen_numerico_w()`, reporte_frecuencias.R):
#   - cuentan los casos con valor finito y peso finito mayor que 0;
#   - la media es la media ponderada;
#   - el cuantil p es el primer valor, en orden, cuyo peso acumulado alcanza la proporción p.
#
# Sin peso, o con todos los pesos iguales, el cuantil es el de siempre en estas láminas (`stats::quantile`, tipo 7, que
# interpola): ninguna lámina sin ponderar cambia. Esa interpolación no es la del resumen de Analítica, que tampoco
# interpola sin peso; es una diferencia anterior a este archivo.
#
# Si se pondera se decide una vez, con los pesos de toda la base de la lámina, y no grupo por grupo: al ponderar por la
# misma variable del cruce el peso es constante dentro de cada grupo, y cada grupo debe usar la definición del total.
#
# Supuestos: la prueba t usa el tamaño efectivo de Kish, que no considera la relación entre el peso y el valor; los
# bigotes de la caja llegan a 1.5 veces el rango intercuartil acotado por el mínimo y el máximo.

#' Peso limpio de una columna: lo que no es un número finito vale 0 (como `.peso_vec()`); sin columna, todos 1
#' @keywords internal
.graficos_peso_columna <- function(data, var_peso = NULL) {
  if (is.null(var_peso)) return(rep(1, nrow(data)))
  if (!var_peso %in% names(data)) stop("`var_peso` no existe en `data`.", call. = FALSE)
  w <- suppressWarnings(as.numeric(data[[var_peso]]))
  w[!is.finite(w)] <- 0
  w
}

#' ¿Los pesos distinguen casos? `FALSE` sin pesos o con todos iguales
#' @keywords internal
.graficos_pesos_distintos <- function(w) {
  if (is.null(w)) return(FALSE)
  w <- w[is.finite(w) & w > 0]
  length(w) > 1L && (max(w) - min(w)) > 1e-9 * max(w)
}

#' Media ponderada de los casos con valor y peso mayor que 0
#' @keywords internal
.graficos_media_w <- function(x, w = NULL) {
  x <- suppressWarnings(as.numeric(x))
  if (is.null(w)) w <- rep(1, length(x))
  ok <- is.finite(x) & is.finite(w) & w > 0
  if (!any(ok)) return(NA_real_)
  stats::weighted.mean(x[ok], w[ok])
}

#' Cuantiles de una variable numérica, ponderados si los pesos distinguen casos
#'
#' @param x Valores.
#' @param w Pesos alineados con `x`, o `NULL`.
#' @param probs Proporciones entre 0 y 1.
#' @param ponderar Si se usa la definición ponderada. Por defecto lo deciden los pesos recibidos; quien calcula por
#'   grupo pasa la decisión tomada con los pesos de toda la base.
#' @return Vector numérico alineado con `probs`.
#' @keywords internal
.graficos_cuantil_w <- function(x, w = NULL, probs = c(.25, .5, .75), ponderar = NULL) {
  x <- suppressWarnings(as.numeric(x))
  if (is.null(w)) w <- rep(1, length(x))
  ok <- is.finite(x) & is.finite(w) & w > 0
  x <- x[ok]; w <- w[ok]
  if (!length(x)) return(rep(NA_real_, length(probs)))
  if (is.null(ponderar)) ponderar <- .graficos_pesos_distintos(w)
  if (!isTRUE(ponderar)) return(stats::quantile(x, probs = probs, names = FALSE, type = 7))
  ord <- order(x)
  x <- x[ord]
  acumulado <- cumsum(w[ord]) / sum(w)
  vapply(probs, function(p) {
    j <- which(acumulado >= p)[1]
    if (is.na(j)) x[length(x)] else x[j]
  }, numeric(1))
}

#' Valor p de la prueba t de una muestra contra una referencia, con pesos
#'
#' Media y varianza ponderadas, y tamaño efectivo de Kish (suma de pesos al cuadrado entre suma de pesos cuadrados). Con
#' pesos iguales es `stats::t.test(x, mu = mu)`.
#' @return Valor p, o `NA` con menos de dos casos o sin variación.
#' @keywords internal
.graficos_t_una_muestra_w <- function(x, w = NULL, mu) {
  x <- suppressWarnings(as.numeric(x))
  if (is.null(w)) w <- rep(1, length(x))
  ok <- is.finite(x) & is.finite(w) & w > 0
  x <- x[ok]; w <- w[ok]
  if (length(x) < 2L) return(NA_real_)
  n_ef <- sum(w)^2 / sum(w^2)
  media <- stats::weighted.mean(x, w)
  varianza <- sum(w * (x - media)^2) / sum(w) * n_ef / (n_ef - 1)
  if (!is.finite(varianza) || varianza <= 0 || n_ef <= 1) return(NA_real_)
  t <- (media - mu) / sqrt(varianza / n_ef)
  2 * stats::pt(-abs(t), df = n_ef - 1)
}
