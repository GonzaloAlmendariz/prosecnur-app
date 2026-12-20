# =============================================================================
# dashboard_tablero_geo_estudio.R: el territorio del tablero, desde la pregunta de lugar del estudio
# =============================================================================
#
# El Dashboard declara su territorio por base (Datos, Territorio). Desde el 2026-12-19 la pregunta de lugar y el ubigeo
# de cada opción se marcan una vez para todo el estudio, en Formularios o en Procesamiento (territorio_estudio.R). Si la
# base no declara un territorio propio, el tablero toma ese: una base con una sola pregunta de lugar no pide declararla
# otra vez. Con dos o más, el tablero sigue pidiendo que se elija en Datos, Territorio.

#' El territorio del tablero: el declarado en el documento o, sin él, la pregunta de lugar del estudio
#' @param fuente Fuente del tablero (`sid`, `base`, `data`).
#' @return El territorio con la forma de `.tablero_norm_territorio`, o NULL.
#' @keywords internal
.tablero_territorio_efectivo <- function(fuente, territorio) {
  if (!is.null(territorio)) return(territorio)
  .tablero_territorio_del_estudio(fuente)
}

#' @keywords internal
.tablero_territorio_del_estudio <- function(fuente) {
  if (is.null(fuente$sid) || is.null(fuente$base)) return(NULL)
  inst <- tryCatch(estudio_inst_sources(fuente$sid)[[fuente$base]], error = function(e) NULL)
  if (is.null(inst)) return(NULL)
  lugares <- tryCatch(territorio_estudio_lugares(inst), error = function(e) list())
  lugares <- Filter(function(l) l$variable %in% names(fuente$data) && any(nzchar(l$opciones$ubigeo)), lugares)
  if (length(lugares) != 1L) return(NULL)
  l <- lugares[[1]]
  op <- l$opciones[nzchar(l$opciones$ubigeo), , drop = FALSE]
  list(variable = l$variable, nivel = l$nivel,
       ambitos = lapply(seq_len(nrow(op)), function(i) list(codigo = op$codigo[[i]], ubigeo = op$ubigeo[[i]])))
}
