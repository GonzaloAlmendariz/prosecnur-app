# dashboard_tablero_mediana.R: la mediana de una pregunta numérica en el tablero (checklist del Dashboard, R23).
#
# Cifra: la fila "Mediana (Percentil 50)" del resumen numérico de Analítica (`.freq_resumen_archivo()`,
# reporte_frecuencias.R), la misma tabla de la que el tablero toma la media (`.tablero_medida_media`,
# dashboard_tablero_resolver.R). Aquí no se calcula ningún cuantil.
#   - Con peso (la columna `peso` de la base): el primer valor, en orden, cuyo peso acumulado alcanza la mitad del peso
#     total (`.resumen_numerico_w()`); cuentan los casos con valor finito y peso mayor que 0.
#   - Sin peso, la misma regla con peso 1: con un número par de casos es el menor de los dos centrales, sin interpolar.
#     Las láminas de Gráficos sin peso interpolan (`stats::quantile`, tipo 7; graficos_estadisticos_ponderados.R): con
#     4 casos 1, 2, 3, 4 el tablero y Analítica dan 2 y la lámina da 2.5. Esa diferencia es anterior a este archivo.
#   - Redondeo: un decimal, como la media y el resumen de Analítica.
#
# Base y denominador: los casos válidos de la pregunta en el corte, los mismos de la media (fila "Casos válidos").
# Nivel: el del corte que llega (estudio sin filtro; la categoría del filtro con él).
#
# Mínimo de casos y estado: los de la media de la misma pregunta con el mismo corte. Una mediana no se despeja
# restando, pero su base sí (los casos válidos del total menos los de las demás categorías del filtro); por eso se
# publica exactamente donde se publica la media, con la protección entre estados de la media
# (`.tablero_estado_final`, dashboard_tablero_entre_estados.R). Igual que la media, no se parte por un segmento
# (dashboard_tablero_consulta_segmento.R).

TABLERO_MEDIANA_FILA <- "Mediana (Percentil 50)"

#' Mediana de una pregunta numérica: celdas, base y valor sin redondear de la tabla
#'
#' @param fuente Fuente del resolver. @param data Base ya filtrada por el corte.
#' @param var Variable numérica. @param minimo Umbrales ya normalizados.
#' @return `list(base, avisos, valor_crudo, celdas)`, la forma de `.tablero_medida_media`.
#' @keywords internal
.tablero_medida_mediana <- function(fuente, data, var, minimo) {
  if (!var %in% names(data)) {
    .tablero_consulta_error(sprintf("'%s' no es una columna numérica de la base.", var), variable = var)
  }
  crudo <- data[[var]]
  presentes <- !is.na(crudo) & nzchar(as.character(crudo))
  if (any(presentes) && !any(is.finite(suppressWarnings(as.numeric(as.character(crudo[presentes])))))) {
    .tablero_consulta_error(sprintf("'%s' no es numérica: la mediana no se puede calcular.", var), variable = var)
  }
  tabn <- .freq_resumen_archivo(data, var)
  i_mediana <- which(tabn$estadistico == TABLERO_MEDIANA_FILA)
  i_casos <- which(tabn$estadistico == "Casos válidos")
  if (length(i_mediana) != 1L || length(i_casos) != 1L) {
    stop_internal("El resumen numérico de Analítica no trae 'Mediana (Percentil 50)' y 'Casos válidos'.")
  }
  base <- as.integer(tabn$valor[[i_casos]])
  valor <- as.numeric(tabn$valor[[i_mediana]])
  estado <- .tablero_estado_celdas(base, base, minimo)
  list(base = base, avisos = list(), valor_crudo = valor,
       celdas = .tablero_celdas("mediana", "Mediana", valor, base, base, estado))
}

#' Protección entre estados de la mediana: el estado de la media de la misma pregunta y el mismo corte
#' @keywords internal
.tablero_proteger_mediana <- function(fuente, consulta, var, res, corte, minimo, filtros) {
  de_la_media <- consulta
  de_la_media$medida <- "media"
  fin <- .tablero_estado_final(fuente, de_la_media, var, corte, minimo, filtros, NULL)
  if (isTRUE(fin$cerrado)) return(.tablero_ee_cerrar(res, var))
  if (!length(fin$estado) || !length(res$celdas)) return(res)
  estado <- fin$estado[[1]]
  if (identical(estado, res$celdas[[1]]$estado)) return(res)
  res$celdas <- .tablero_celdas("mediana", "Mediana", res$valor_crudo, res$base, res$base, estado)
  res$avisos[[length(res$avisos) + 1L]] <- list(
    codigo = "mediana_protege_otro_estado",
    mensaje = sprintf("La mediana de '%s' no se publica en este estado: con los casos del total y los de las demás categorías del filtro se podrían calcular los de una que no se publica.", var))
  res
}

#' La mediana tal como la pide el resolver: la cifra y, en modo estricto con un filtro, su protección entre estados
#'
#' Es la entrada de `.tablero_calcular_consulta` (dashboard_tablero_resolver.R) para `medida = "mediana"`, con la
#' misma condición con que la media pasa por `.tablero_proteger_media`.
#' @param modo `.tablero_modo(fuente, minimo)`.
#' @keywords internal
.tablero_mediana_calcular <- function(fuente, data, var, minimo, consulta, corte, filtros, modo) {
  res <- .tablero_medida_mediana(fuente, data, var, minimo)
  if (isTRUE(modo$estricta) && length(corte)) res <- .tablero_proteger_mediana(fuente, consulta, var, res, corte, minimo, filtros)
  res
}
