# Codificación: una pregunta abierta con varios códigos por respuesta.
#
# Una abierta sin pregunta cerrada (solitaria o "Otro" sin unir) sale como opción
# única salvo que alguna persona tenga más de un código. Hasta ahora eso solo
# pasaba con los casos de la matriz Excel (`matrix_cases`): en la mesa no había
# cómo pedirlo. El analista lo elige por pregunta ("Varios códigos por
# respuesta") y queda guardado en el estado de codificación de la base
# (`varios_codigos`, se guarda en el .pulso con el resto del estado).
#
# Con la opción activa, o con un mismo texto puesto en dos códigos, el puente a
# la plantilla escribe una columna 0/1 por código (`.patch_text_matrix_sm_sheet`)
# y el resto del pipeline ya la trata como selección múltiple: la base adaptada
# lleva `<texto>_recod` con los códigos separados por espacio más sus dummies,
# el instrumento declara `select_multiple`, y de ahí salen el SAV y el libro de
# códigos.

#' ¿La abierta `parent` admite varios códigos por respuesta?
#' @keywords internal
codificacion_varios_codigos_activo <- function(sid, parent, source = NULL) {
  set <- codif_get(sid, "varios_codigos", source = source) %||% list()
  isTRUE(set[[as.character(parent %||% "")]])
}

#' Guarda la elección "varios códigos por respuesta" de una abierta.
#' Solo vale para preguntas de texto: en una pareja el tipo lo fija la cerrada.
#' @keywords internal
codificacion_varios_codigos_guardar <- function(sid, parent, activo) {
  parent <- as.character(parent %||% "")[1]
  if (is.na(parent) || !nzchar(parent)) stop_api(400, "E_NO_PARENT", "Falta 'parent'.")
  draft <- codif_get(sid, "familias_draft")
  rows <- draft$rows %||% list()
  row <- NULL
  for (r in rows) {
    if (identical(as.character(r$parent %||% ""), parent)) { row <- r; break }
  }
  if (is.null(row)) {
    stop_api(404, "E_NO_PARENT_ROW", sprintf("No se encontró la pregunta '%s' en Codificación.", parent))
  }
  if (!identical(as.character(row$tipo %||% ""), "text")) {
    stop_api(
      409, "E_VARIOS_CODIGOS_SOLO_ABIERTAS",
      "Solo una pregunta abierta elige si admite varios códigos: en un \"Otro\" unido el tipo lo fija su pregunta."
    )
  }
  set <- codif_get(sid, "varios_codigos") %||% list()
  if (isTRUE(activo)) set[[parent]] <- TRUE else set[[parent]] <- NULL
  codif_set(sid, "varios_codigos", set)
  list(ok = TRUE, parent = parent, varios_codigos = isTRUE(activo))
}

#' ¿Algún texto quedó en dos códigos? (misma normalización que el puente)
#' @keywords internal
.codif_texto_en_varios_grupos <- function(grupos) {
  if (!is.list(grupos) || !length(grupos)) return(FALSE)
  vistos <- character(0)
  for (g in grupos) {
    textos <- unique(.normalize_text(as.character(unlist(g$respuestas %||% list(), use.names = FALSE))))
    textos <- textos[!is.na(textos) & nzchar(textos)]
    if (any(textos %in% vistos)) return(TRUE)
    vistos <- c(vistos, textos)
  }
  FALSE
}

#' Una abierta sale como selección múltiple si lo pidió el analista, si trae
#' casos de la matriz o si un texto quedó en dos códigos.
#' @keywords internal
.codif_texto_sale_multiple <- function(grupos, forzado = FALSE) {
  isTRUE(forzado) || .groups_have_matrix_cases(grupos) || .codif_texto_en_varios_grupos(grupos)
}

#' Cuerpo JSON de POST /api/codificacion/varios-codigos.
#' @keywords internal
.codif_varios_codigos_body <- function(req) {
  body_raw <- if (!is.null(req$bodyRaw)) rawToChar(req$bodyRaw) else (req$postBody %||% "")
  if (!nzchar(body_raw)) stop_api(400, "E_EMPTY_BODY", "Body vacío.")
  Encoding(body_raw) <- "UTF-8"
  tryCatch(
    jsonlite::fromJSON(body_raw, simplifyVector = FALSE),
    error = function(e) stop_api(400, "E_BAD_JSON", conditionMessage(e))
  )
}
