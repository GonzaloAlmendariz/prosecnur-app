# Revisión del tablero con la que se armó un publicado (zip o HTML único).
#
# Los enlaces ya decían "El tablero cambió después de publicarse" comparando la revisión publicada con
# la vigente (dashboard_tablero_enlace.R). Un zip o un HTML único no lo decían: Publicados listaba el
# archivo sin saber si seguía al día. El `tablero.json` de cada paquete trae su `revision`; aquí se lee
# para que `.tablero_publicados` sume `revision` y `desactualizado`. La comparación es por revisión del
# documento: un cambio en la base sin tocar el tablero no la mueve, igual que en los enlaces.

#' Revisión y título del documento dentro de un publicado
#'
#' El título también sale de aquí: sin él, un paquete leído de la carpeta al volver a abrir el proyecto
#' se listaba solo con el nombre del archivo.
#' @param path Ruta del zip o del HTML único.
#' @param formato "zip" o "html".
#' @return `list(revision, titulo)`: entero o `NA_integer_`, y texto o `NA_character_`.
#' @keywords internal
.tablero_publicado_documento <- function(path, formato) {
  vacio <- list(revision = NA_integer_, titulo = NA_character_)
  if (!is.character(path) || length(path) != 1L || is.na(path) || !file.exists(path)) return(vacio)
  doc <- tryCatch({
    if (identical(formato, "html")) {
      d <- .tablero_html_capturas(.tablero_html_texto(.tablero_html_bytes(path)), .TABLERO_HTML_RE_DATO)
      k <- which(d$ruta == "tablero.json")
      if (length(k) != 1L) NULL else jsonlite::fromJSON(.tablero_html_unico_desescapar(d$contenido[[k]]), simplifyVector = FALSE)
    } else {
      con <- unz(path, "tablero.json", encoding = "UTF-8")
      on.exit(close(con), add = TRUE)
      jsonlite::fromJSON(paste(readLines(con, warn = FALSE), collapse = "\n"), simplifyVector = FALSE)
    }
  }, error = function(e) NULL, warning = function(w) NULL)
  if (is.null(doc)) return(vacio)
  r <- suppressWarnings(as.integer(doc$revision %||% NA_integer_))
  t <- doc$identidad$titulo
  t <- if (is.character(t) && length(t) == 1L && !is.na(t) && nzchar(trimws(t))) trimws(t) else NA_character_
  list(revision = if (length(r) != 1L) NA_integer_ else r, titulo = t)
}

#' Revisión del documento dentro de un publicado
#' @keywords internal
.tablero_publicado_revision <- function(path, formato) {
  .tablero_publicado_documento(path, formato)$revision
}

#' ¿El tablero cambió después de armar este publicado?
#' @keywords internal
.tablero_publicado_desactualizado <- function(revision, vigente) {
  !is.na(revision) && !is.na(vigente) && vigente > revision
}
