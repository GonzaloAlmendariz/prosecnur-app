# graficos_cobertura_publicos.R — la cobertura cuenta públicos, no las bases de una serie temporal
#
# Ola 2 (catálogo, recetario sintético): sin `bases` declaradas la cobertura tomaba todas las bases del estudio y listaba
# `estudiantes_2018` y `estudiantes_2021` como públicos sin barra. Son las ediciones anteriores de `estudiantes` (la base
# de una serie, lo que leen `p_serie_temporal` y el comparativo), no públicos de esta medición. Las bases declaradas se
# respetan tal cual.

#
# Revisión metodológica 3 del tablero (2026-11-25): una base hija de un grupo repetido (acnur_pdm, "Evaluación del
# servicio recibido": 667 evaluaciones de 426 personas) tiene una fila por registro, no por persona: sus casos no son
# participantes y no es un público. Se reconoce por el grano que el instrumento declara (`repeat_grain`, kind
# "instancia" o con `parent_base`), la misma señal de la apertura por servicio (graficos_plan_repeat_servicios.R). Sin
# instrumentos a mano (`instrument_sources` del render o los que se pasen) no hay cómo saberlo y la base queda. Quien
# la deja fuera lo dice (`.cobertura_bases_hijas_repeat`); el tablero lo avisa (dashboard_tablero_cobertura.R).

#' ¿El instrumento de una base es el de una hija de un grupo repetido?
#' @keywords internal
.cobertura_es_hija_repeat <- function(inst) {
  if (is.null(inst)) return(FALSE)
  g <- attr(inst, "repeat_grain", exact = TRUE) %||% (if (is.list(inst)) inst[["repeat_grain"]] else NULL)
  if (!is.list(g)) return(FALSE)
  kind <- as.character(g$kind %||% "")[1]
  madre <- as.character(g$parent_base %||% "")[1]
  identical(kind, "instancia") || (!is.na(madre) && nzchar(madre))
}

#' Bases hijas de un grupo repetido entre `bases`, según sus instrumentos
#' @keywords internal
.cobertura_bases_hijas_repeat <- function(bases, inst_sources = dynGet("instrument_sources", ifnotfound = NULL)) {
  bases <- as.character(bases)
  if (!length(inst_sources)) return(character(0))
  bases[vapply(bases, function(b) .cobertura_es_hija_repeat(inst_sources[[b]]), logical(1))]
}

#' Bases que son públicos: sin las ediciones anteriores de otra base (`<base>_<año>` cuando `<base>` existe) ni las hijas
#' de un grupo repetido
#' @param inst_sources Instrumentos por base. Se pasa siempre explícito: un valor por defecto leído de la pila daba una
#'   lista distinta en el endpoint (que lo llama `inst_sources`) y en el render (`instrument_sources`).
#' @keywords internal
.cobertura_bases_publico <- function(bases, inst_sources = list()) {
  bases <- as.character(bases)
  m <- regmatches(bases, regexec("^(.+)_((19|20)[0-9]{2})$", bases))
  de_serie <- vapply(m, function(x) length(x) >= 2L && x[2] %in% bases, TRUE)
  hijas <- bases %in% .cobertura_bases_hijas_repeat(bases, inst_sources)
  bases[!de_serie & !hijas]
}
