# Aviso `total_sobre_otra_base` de la tarjeta de diferencias (contrato E3, sección 20.3; fila A4 de
# docs/qa/checklist-dashboard-reforma-2026-11-20.md).
#
# La tarjeta toma el total de la frecuencia (la base analítica) y cada grupo del cruce (la base que prepara Cruces).
# Si las exclusiones de categorías de Cruces quitan casos, son dos bases y la tarjeta lo dice con sus dos números:
#
#   casos_analitica  casos de la base analítica con el corte efectivo de la tarjeta
#   casos_cruces     casos de la base que prepara Cruces con el mismo corte
#
# Denominador, base y nivel. Los dos son el conteo del resolver (`.tablero_medida_conteo` sin variable, el del
# bloque Cifra de casos y de `casos_total` del mapa): registros sin ponderar con peso mayor que cero, en la unidad
# de la base, con el corte efectivo del cruce de la tarjeta (los filtros fijos de la página y del bloque y los del
# lector que aplican). Nivel: ese corte entero, no la pregunta: quien no respondió la pregunta de la tarjeta también
# cuenta. La base de la pregunta es `total.base` y la de cada grupo, su `base`.
#
# Hasta el 2026-11-25 los dos números eran `nrow()` de cada base: filas, también las de peso cero, y sin el corte.
# Con un peso que tiene ceros escribían más casos de los que cuentan, y un filtro no los movía.
#
# Cuándo va. Cuando los dos conteos son distintos. Si Cruces solo quita filas de peso cero, las dos bases cuentan
# los mismos casos y no va. En protección estricta, con la regla de los casos que quita Cruces
# (`.tablero_casos_de_cruces_se_publican`, dashboard_tablero_casos_fuera.R): no va si alguno de los dos conteos no
# se publica, ni, con filtro, si difieren en 1 a `suprimir - 1` casos.
#
# Con un filtro que aplica, hoy la tarjeta no llega a este aviso cuando Cruces quita filas: su cruce falla antes
# (`.tablero_exigir_cruces_mismas_filas`).

TABLERO_AVISO_TOTAL_OTRA_BASE <- "total_sobre_otra_base"

#' Casos de la base analítica y de la que prepara Cruces, con el mismo corte
#'
#' @param fuente Fuente del resolver. @param fc Fuente de Cruces (`.tablero_fuente_cruces`).
#' @param corte Corte efectivo del cruce de la tarjeta.
#' @return `list(analitica, cruces)`, enteros.
#' @keywords internal
.tablero_dif_casos_de_las_bases <- function(fuente, fc, corte) {
  sin_minimo <- list(suprimir = 0L, insuficiente = 0L)
  contar <- function(data) {
    as.integer(.tablero_medida_conteo(fuente, .tablero_filtrar(data, corte), list(variables = list()), sin_minimo)$base)
  }
  list(analitica = contar(fuente$data), cruces = contar(fc$data))
}

#' Aviso `total_sobre_otra_base` de una tarjeta, o ninguno
#'
#' @param fuente Fuente del resolver. @param fc Fuente de Cruces del grupo de la tarjeta.
#' @param corte Corte efectivo del cruce de la tarjeta. @param modo `.tablero_modo` de la fuente.
#' @return Lista con cero o un aviso `{codigo, mensaje, casos_cruces, casos_analitica}`.
#' @keywords internal
.tablero_dif_aviso_total_otra_base <- function(fuente, fc, corte, modo) {
  n <- .tablero_dif_casos_de_las_bases(fuente, fc, corte)
  if (anyNA(unlist(n))) stop_internal("La tarjeta de diferencias no pudo contar los casos de sus dos bases.")
  if (identical(n$analitica, n$cruces)) return(list())
  if (!.tablero_casos_de_cruces_se_publican(n$analitica, n$cruces, corte, modo)) return(list())
  list(list(codigo = TABLERO_AVISO_TOTAL_OTRA_BASE,
            mensaje = sprintf("%sCruces trabaja sobre %s y la base analítica sobre %s (exclusiones de Cruces): el total es el de la base analítica y los grupos, el de Cruces.",
                              if (length(corte)) "Con este filtro, " else "", .tablero_aviso_casos(n$cruces),
                              .tablero_aviso_cifra(n$analitica)),
            casos_cruces = n$cruces, casos_analitica = n$analitica))
}
