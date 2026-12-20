# =============================================================================
# graficos_plan_mapa_lugar.R: el plan sugerido dibuja la pregunta de lugar como mapa
# =============================================================================
#
# Diagnóstico de mapas (2026-12-19): el plan sugerido nunca proponía un mapa y pintaba el distrito del encuestado como
# barras. Una pregunta marcada como lugar (territorio_estudio.R), con al menos dos opciones con su código del INEI, se
# propone como "Mapa de encuestados por área". Lo demás de la lámina (título, sección, base) se conserva.

#' Cambia a mapa el gráfico de cada lámina cuya pregunta es un lugar del estudio
#' @param inst_sources Instrumentos por fuente (`estudio_inst_sources`), con la marca de lugar ya superpuesta.
#' @keywords internal
.graficos_plan_mapa_lugares <- function(slides, inst_sources) {
  if (!length(slides) || !length(inst_sources)) return(slides)
  lugares <- lapply(inst_sources, function(inst) tryCatch(territorio_estudio_lugares(inst), error = function(e) list()))
  if (!any(lengths(lugares) > 0L)) return(slides)
  unica <- if (length(inst_sources) == 1L) names(inst_sources)[[1]] else NA_character_
  lapply(slides, function(s) {
    graf <- (s$payload %||% list())$grafico
    if (!is.list(graf) || !length(graf$graficador)) return(s)
    args <- graf$args %||% list()
    ref <- .graficos_scalar_chr(args$var, "")
    if (!nzchar(ref) || length(args$cruces %||% NULL) || length(args$vars %||% NULL)) return(s)
    partes <- .graficos_ref_parts(ref)
    fuente <- if (nzchar(partes$source %||% "")) partes$source else unica
    lugar <- if (is.na(fuente)) NULL else lugares[[fuente]][[partes$name]]
    if (is.null(lugar) || sum(nzchar(lugar$opciones$ubigeo %||% character(0))) < 2L) return(s)
    s$payload$grafico <- list(graficador = "p_mapa_distribucion",
                              args = c(list(var = ref), args[intersect(names(args), c("filtros", "titulo"))]))
    s
  })
}
