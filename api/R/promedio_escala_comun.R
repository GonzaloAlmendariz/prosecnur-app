# Promedio de una escala: la función única que usan la lámina (`graficos_promedio_escala.R`) y el tablero
# (`dashboard_tablero_promedio.R`). Decisión D7 de la revisión metodológica (2026-12-19): la misma pregunta da el mismo
# promedio en el PPT, el Dashboard y el recorrido.
#
# Se promedian los CÓDIGOS de las opciones que entran, ponderados por su peso (casos ponderados o proporciones). Cada
# superficie decide antes qué opciones entran (sin no respuesta ni códigos especiales) y si la lista es una escala; aquí
# solo se calcula.

#' Promedio ponderado de los códigos de una escala
#'
#' @param codigos Códigos numéricos (o convertibles a número) de las opciones que entran.
#' @param pesos Casos ponderados o proporciones de cada opción.
#' @return Un número, o `NA_real_` si algún código no es número o los pesos no suman más que cero.
#' @keywords internal
.promedio_escala_comun <- function(codigos, pesos) {
  x <- suppressWarnings(as.numeric(codigos))
  w <- suppressWarnings(as.numeric(pesos))
  if (!length(x) || length(x) != length(w) || !all(is.finite(x)) || !all(is.finite(w))) return(NA_real_)
  s <- sum(w)
  if (!isTRUE(s > 0)) return(NA_real_)
  sum(x * w) / s
}

#' ¿La lista de la pregunta es una escala para el promedio?
#'
#' La misma fuente que el tablero (`.tablero_escala_confirmada`): las listas ordinales efectivas de Analítica, que
#' Gráficos estampa en `inst$listas_ordinales`. `NA` sin lista o sin esa marca (un plan que se dibuja fuera de la app):
#' entonces deciden las opciones de la tabla, como antes.
#' @keywords internal
.promedio_escala_confirmada <- function(inst, list_name) {
  if (is.null(inst) || is.null(list_name) || is.na(list_name) || !nzchar(list_name)) return(NA)
  if (is.null(inst$listas_ordinales)) return(NA)
  list_name %in% as.character(inst$listas_ordinales)
}

#' Aviso del promedio que no se publica porque la lista no es una escala; devuelve `FALSE` para apagar `mostrar_promedio`
#' @keywords internal
.promedio_sin_escala_aviso <- function() {
  .pulso_aviso(.aviso_en_lamina(paste0(
    "el promedio se omite: la lista de opciones no está marcada como escala en Analítica. ",
    "Márcala en Analítica para promediarla.")))
  FALSE
}
