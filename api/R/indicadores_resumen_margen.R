# Margen de error de una cifra de indicador (ADR 0153; F5.2 de la reforma, decisión 27 del checklist).
#
# Gonzalo, 2026-12-03: "Effective n from the weight". El margen va al 95 % con el tamaño efectivo de Kish,
# n_ef = (suma de pesos)^2 / suma de pesos^2, que solo mira el peso; no declara estratos ni conglomerados. Sin
# ponderación, n_ef es el número de casos con valor. Las letras del indicador sí usan el diseño cuando el estudio lo
# declara (`metodo = "diseno"`, indicadores_resumen_letras.R). En ese caso este margen subestimaría la precisión real
# (el ADR 0127 midió efectos de diseño de hasta 2.6), así que no se publica y el pie dice por qué (decisión 27 del
# checklist de indicadores, corregida el 2026-12-06).
#
# Un porcentaje de 0 % o 100 % (o un neto con todos los casos en un extremo) tiene varianza 0: el margen de Wald sería
# "± 0.0 puntos", una precisión que la muestra no da. Esa celda no publica margen, igual que Cruces marca esos casos
# aparte (ADR 0127 §4).
#
# Aplica donde la cifra es una media del valor por caso: porcentaje y neto (en puntos porcentuales, sobre la escala de
# 0 a 100), promedio y promedio de la razón por caso (en la unidad del indicador). La mediana, la suma, la razón de
# totales y la clasificación no tienen un margen de esta forma: dan NULL.
#
# Error estándar = raíz(varianza ponderada / n_ef); la varianza es la de la celda (`.indicadores_resumen_calcular`),
# que en un porcentaje es p(1 - p). Margen = 1.96 por el error estándar.

INDICADORES_PIE_MARGEN <- "Margen de error al 95 % con el tamaño efectivo de la muestra por el peso (Kish); no considera estratos ni conglomerados."
INDICADORES_PIE_MARGEN_DISENO <- "Sin margen de error: el estudio declara estratos o conglomerados y el margen por el peso no los considera."
INDICADORES_PIE_MARGEN_SIN_PESO <- "Margen de error al 95 % sobre los casos con valor; no considera estratos ni conglomerados."

#' ¿La significancia vigente del estudio usa el diseño (estratos o conglomerados)?
#' @keywords internal
.indicadores_margen_por_diseno <- function(significancia) {
  spec <- tryCatch(.cruces_significancia_normalizar(.sig_spec_vigente(significancia)), error = function(e) NULL)
  identical(spec$metodo, "diseno")
}

#' Tamaño efectivo de Kish de los pesos de una celda
#' @keywords internal
.indicadores_n_efectivo <- function(ws) {
  ws <- ws[is.finite(ws) & ws > 0]
  if (!length(ws)) return(NA_real_)
  sum(ws)^2 / sum(ws^2)
}

#' Margen de error al 95 % y n efectivo de una celda
#'
#' @param ctx contexto del resumen (`.indicadores_resumen_preparar`).
#' @param ws pesos de los casos con valor de la celda.
#' @param varianza varianza ponderada del valor por caso en la celda.
#' @return lista con `margen` (NULL si no aplica) y `n_efectivo`.
#' @keywords internal
.indicadores_resumen_margen <- function(ctx, ws, varianza) {
  r <- ctx$resumen
  aplica <- r %in% c("porcentaje", "neto", "promedio") || (identical(r, "razon") && identical(ctx$razon_modo, "por_caso"))
  n_ef <- .indicadores_n_efectivo(ws)
  if (isTRUE(ctx$margen_por_diseno)) return(list(margen = NULL, n_efectivo = NULL))
  if (!aplica || !is.finite(n_ef) || n_ef < 2 || !is.finite(varianza)) return(list(margen = NULL, n_efectivo = NULL))
  if (r %in% c("porcentaje", "neto") && varianza <= 0) return(list(margen = NULL, n_efectivo = NULL))
  escala <- if (r %in% c("porcentaje", "neto")) 100 else 1
  list(margen = escala * stats::qnorm(0.975) * sqrt(varianza / n_ef), n_efectivo = n_ef)
}
