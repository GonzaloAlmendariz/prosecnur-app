# Resolutor de "ind:<id>" en la cobertura de Gráficos (ADR 0153 §5; F3.3 de la reforma de indicadores).
#
# Una lámina cita un indicador por su id, nunca por su columna. La cobertura del plan compara las refs con las variables
# del instrumento, así que antes de contar se traduce cada "ind:<id>" (o "base$ind:<id>") a la columna materializada de
# su valor por caso, "base$<columna>". Un id que ya no existe queda fuera de la cuenta: la lámina dirá "Indicador
# retirado" al dibujarse (graficos_cifra_indicador.R).

#' Traduce las refs de indicadores de un plan a la columna de su valor por caso
#'
#' @param refs refs del plan (`.graficos_collect_plan_refs`).
#' @param s sesión (lee la clave `indicadores` y las calculadas de cada base).
#' @return las mismas refs, con cada "ind:<id>" reemplazada por "base$<columna>"; las que no se resuelven se quitan.
#' @keywords internal
.graficos_resolver_refs_indicador <- function(refs, s) {
  refs <- as.character(refs %||% character(0))
  es_ind <- vapply(refs, .graficos_es_ref_indicador, logical(1), USE.NAMES = FALSE)
  if (!any(es_ind) || is.null(s)) return(refs[!es_ind | is.null(s)])
  doc <- tryCatch(.indicadores_leer(s), error = function(e) NULL)
  bases <- names((doc %||% list())$bases %||% list())
  resolver_una <- function(ref) {
    id <- sub("^.*ind:", "", ref)
    base <- if (grepl("$", ref, fixed = TRUE)) sub("\\$.*$", "", ref) else NA_character_
    candidatas <- if (is.na(base)) bases else intersect(base, bases)
    for (b in candidatas) {
      inds <- doc$bases[[b]]$indicadores %||% list()
      ind <- Find(function(i) identical(.origen_externo_chr(i$id), id), inds)
      if (is.null(ind)) next
      calcs <- s$estudio$bases[[b]]$variables_calculadas %||% list()
      k <- .indicadores_calculada_de(calcs, id)
      columna <- if (!is.na(k)) .origen_externo_chr(calcs[[k]]$nombre) else .origen_externo_chr(ind$columna %||% "")
      if (!nzchar(columna %||% "")) return(NA_character_)
      return(paste0(b, "$", columna))
    }
    NA_character_
  }
  out <- refs
  out[es_ind] <- vapply(refs[es_ind], resolver_una, character(1), USE.NAMES = FALSE)
  unique(out[!is.na(out) & nzchar(out)])
}
