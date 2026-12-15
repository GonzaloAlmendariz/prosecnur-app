# Catálogo de variables por fuente, recordado por la huella de sus filas.
#
# Cada sync arma `source_metadata$variables_by_source` con
# `.monitoreo_snapshot_variable_stats_for_source`, que recorre todas las
# columnas de cada fuente (cobertura, ejemplos, reparto por categoría). Medido
# con DCI (2026-12-01): el universo tiene 140 columnas y 54.702 contactos, no
# cambia entre syncs y se recalculaba entero en cada uno.
#
# Se recuerda el resultado por fuente, con la huella exacta de lo que la
# función lee: las filas de la fuente con todas sus columnas, las etiquetas que
# usaría y la variable de código declarada. Si cualquiera cambia, se recalcula.
# El memo vive en el proceso del backend, donde corre el cierre del sync
# (`monitoreo_sync_snapshot_artifacts_light`); una entrada por fuente.

.monitoreo_variables_por_fuente_memo <- new.env(parent = emptyenv())

#' Lo mismo que `.monitoreo_snapshot_variable_stats_for_source`, recordado.
#' @keywords internal
.monitoreo_variables_por_fuente_cacheadas <- function(data, source_id, source = NULL, max_variables = 220L) {
  calcular <- function() .monitoreo_snapshot_variable_stats_for_source(data, source_id, source, max_variables = max_variables)
  source_id <- .monitoreo_scalar(source_id, "")
  if (!requireNamespace("digest", quietly = TRUE) || !nzchar(source_id) ||
      is.null(data) || !is.data.frame(data) || !nrow(data) || !".source_id" %in% names(data)) {
    return(calcular())
  }
  idx <- which(as.character(data$.source_id) == source_id)
  if (!length(idx)) return(list())
  etiquetas <- .monitoreo_source_variable_label_map(data)[[source_id]] %||% .monitoreo_variable_label_map(data)
  huella <- digest::digest(list(
    "variables_por_fuente_v1",
    data[idx, , drop = FALSE],
    etiquetas,
    .monitoreo_scalar((source %||% list())$declared_person_code_var %||% "", ""),
    as.integer(max_variables)
  ), algo = "xxhash64")
  previo <- .monitoreo_variables_por_fuente_memo[[source_id]]
  if (is.list(previo) && identical(previo$huella, huella)) return(previo$valor)
  valor <- calcular()
  assign(source_id, list(huella = huella, valor = valor), envir = .monitoreo_variables_por_fuente_memo)
  valor
}
