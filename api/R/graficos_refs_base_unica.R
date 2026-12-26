# =============================================================================
# graficos_refs_base_unica.R: la base de una pregunta escrita sin ella
# =============================================================================
#
# En un estudio de una sola base la app guarda la pregunta con su nombre (`gestion_1`) y no con su base
# (`default$gestion_1`). Los gráficos que miden por público (Síntesis, Puntajes extremos, Panorama) agrupan por base:
# la completan aquí, donde ya se conocen las fuentes, y los constructores aceptan las dos escrituras.

#' Las referencias con su base; la pregunta escrita sin ella toma la única base del estudio
#'
#' Con varias bases no se adivina: falla y nombra la pregunta.
#' @param sources `list(data_sources, inst_sources)`.
#' @keywords internal
.refs_con_su_base <- function(refs, sources) {
  refs <- as.character(unlist(refs))
  out <- vapply(refs, .regla_preguntas_calificar, "", sources = sources, USE.NAMES = FALSE)
  if (anyNA(out)) {
    stop_api(400, "E_REF_SIN_BASE",
             sprintf("Falta indicar de qué base es la pregunta: %s.", paste(refs[is.na(out)], collapse = ", ")),
             details = list(refs = as.list(refs[is.na(out)])))
  }
  out
}

#' Bases que nombran unas referencias, en su orden; las escritas sin base no nombran ninguna
#' @keywords internal
.refs_bases_nombradas <- function(refs) {
  bases <- unique(vapply(as.character(refs), function(r) .graficos_ref_parts(r)$source, "", USE.NAMES = FALSE))
  bases[nzchar(bases)]
}
