# =============================================================================
# analitica_multiple_por_opciones.R: la múltiple que llega solo en columnas por opción
# =============================================================================
#
# Una pregunta de selección múltiple puede estar en la base sin su columna propia, repartida en una columna 0/1 por
# opción (`canales.1`, `canales/2`). La revisión de datos leía solo la columna propia y decía 0 casos y ninguna opción:
# Categorías respondía que la lista no traía respuestas aunque Frecuencias sí la contaba.

#' Opciones y casos de una múltiple leídos de sus columnas por opción
#'
#' Base: un caso tiene dato si alguna de sus columnas lo tiene. Casos de cada opción: los que valen 1.
#' @param dummy_lookup Lo que devuelve `.analitica_select_multiple_dummy_lookup()`: columna con su pregunta y su código.
#' @return `list(opciones, n_non_missing, n_missing)`, o `NULL` si la pregunta no tiene columnas por opción.
#' @keywords internal
.analitica_multiple_por_opciones <- function(data, parent, dummy_lookup) {
  cols <- names(dummy_lookup)[vapply(dummy_lookup, function(d) identical(as.character(d$dummy_parent), parent), logical(1))]
  if (!length(cols)) return(NULL)
  con_dato <- Reduce(`|`, lapply(cols, function(cn) !is.na(data[[cn]]) & nzchar(as.character(data[[cn]]))))
  list(
    opciones = lapply(cols, function(cn) list(
      code = as.character(dummy_lookup[[cn]]$dummy_option_code),
      label = as.character(dummy_lookup[[cn]]$dummy_option_label),
      count = as.integer(sum(.explorador_es_marca(data[[cn]])))
    )),
    n_non_missing = as.integer(sum(con_dato)),
    n_missing = as.integer(sum(!con_dato))
  )
}
