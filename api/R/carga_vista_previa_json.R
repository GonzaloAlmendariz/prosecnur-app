# Pares columna -> nombre en el archivo, en el JSON de la vista previa de Carga.
#
# jsonlite descarta los nombres de un vector atómico: un alias salía como
# "incidencias_001" y varios como una lista sin la columna a la que corresponden.

#' Vector con nombres a lista con nombres: objeto JSON; vacío es `{}`.
#' @keywords internal
.carga_pares_con_nombre <- function(x) {
  if (!length(x)) return(stats::setNames(list(), character(0)))
  as.list(x)
}
