# =============================================================================
# graficos_diferencias_regla.R: qué diferencias se marcan, según la regla del estudio
# =============================================================================
#
# El gráfico de diferencias marca con la regla de diferencias del estudio (ADR 0128): una prueba estadística si la muestra es
# aleatoria, o una cantidad de puntos y de casos si no lo es. El analista la puede cambiar en su gráfico escribiendo una
# diferencia mínima. La prueba es la de las tarjetas entre públicos (graficos_tarjetas_publicos.R), también entre los grupos de
# una pregunta: cada grupo entra como una fuente (`.grupos_como_fuentes`).

#' Opciones del gráfico de diferencias con lo que pone la regla del estudio
#'
#' Agrega `.grupos` (se comparan los grupos de una pregunta) y, si se pidió marcar, no se escribió una diferencia mínima y la regla
#' del estudio es una prueba, `.marcas`: por tema, si su diferencia es significativa.
#' @keywords internal
.dif_opciones_de_la_regla <- function(el, datos, sources) {
  op <- el$opciones %||% list()
  if (!is.null(el$cruce) && (length(op) || length(unlist(el$grupos)) > 2L)) op$.grupos <- TRUE
  if (!isTRUE(op$marcar_diferencias) || !is.null(op$umbral_diferencia)) return(op)
  regla <- .tpub_regla_de_contexto(.sig_informe_vigente(), sources$data_sources)
  if (identical(regla$prueba, "umbral")) return(op)
  marcas <- tryCatch(.dif_marcas_de_prueba(el, sources, regla), error = function(e) NULL)
  if (is.null(marcas)) {
    .pulso_aviso(.aviso_en_lamina("No se pudo aplicar la prueba del estudio a estas diferencias: ninguna va marcada."))
    marcas <- logical(0)
  }
  op$.marcas <- structure(marcas, alfa = regla$alfa %||% 0.05)
  op
}

#' Por tema, ¿la diferencia que escribe el gráfico es significativa?
#'
#' La diferencia es la del público más alto con el más bajo: decide el par de mayor distancia. La corrección por comparaciones
#' múltiples se hace entre los temas del gráfico.
#' @return Vector lógico con el nombre de cada tema.
#' @keywords internal
.dif_marcas_de_prueba <- function(el, sources, regla) {
  temas <- if (is.null(el$cruce)) .resumen_temas_cortos(el$vars) else .resumen_temas_cortos(.dumbbell_grupos_temas(el$vars, sources))
  if (is.null(el$cruce)) {
    refs <- lapply(temas, function(r) .tpub_refs(trimws(as.character(unlist(r)))))
  } else {
    cx <- .graficos_consolidado_ref_context(el$cruce, sources)
    g <- .grupos_como_fuentes(as.character(unlist(temas)), sources, cx$resolved_variable, cx$source, el$grupos)
    sources <- g$sources
    refs <- lapply(temas, function(r) stats::setNames(rep(.graficos_ref_parts(as.character(unlist(r))[1])$name, length(g$rotulos)), names(g$rotulos)))
  }
  ev <- lapply(names(temas), function(t) if (is.null(refs[[t]])) list(tema = t, estado = "sin_equivalencia") else
    .tpub_evaluar_tema(t, refs[[t]], el$corte, sources, regla, filtros = el$filtros %||% list()))
  ev <- .tpub_veredictos(ev, regla)
  valen <- c("marcada", if (!identical(regla$fragiles, "ocultar")) "fragil")
  stats::setNames(vapply(ev, function(te) {
    p <- te$ev$pares; if (is.null(p) || !nrow(p)) return(FALSE)
    p$veredicto[which.max(abs(p$dif))] %in% valen
  }, NA), names(temas))
}
