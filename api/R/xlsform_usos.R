# xlsform_usos.R — qué depende de un formulario en el resto del estudio.

#' ¿Hay respuestas de este formulario, o pudo haberlas?
#'
#' TRUE con una base cargada que use una de sus revisiones, con una base cuyo formulario no consta (puede ser este) o
#' con el formulario vinculado a Kobo, donde las respuestas pueden existir sin haberse descargado. Con respuestas,
#' cambiar un código parte la serie: el editor deja de proponerlo.
#' @keywords internal
xlsform_form_con_respuestas <- function(s, entry) {
  if (!is.null(xlsform_kobo_de(entry))) return(TRUE)
  form_id <- as.character(entry$id %||% "")[1]
  bases <- ((s %||% list())$estudio %||% list())$bases %||% list()
  revisiones <- unname((s %||% list())$instrument_revisions %||% list())
  dueno <- vapply(revisiones, function(r) as.character((r %||% list())$form_id %||% "")[1], "")
  names(dueno) <- vapply(revisiones, function(r) as.character((r %||% list())$revision_id %||% "")[1], "")
  for (base in bases) {
    if (!isTRUE(suppressWarnings(as.numeric((base %||% list())$n_filas %||% 0)[1]) > 0)) next
    revision <- as.character(base$instrument_revision_id %||% "")[1]
    if (!nzchar(revision) || !revision %in% names(dueno) || identical(dueno[[revision]], form_id)) return(TRUE)
  }
  FALSE
}
