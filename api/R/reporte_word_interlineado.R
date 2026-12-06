# Interlineado de los párrafos del Word del informe de gráficos.
#
# officer 0.6/0.7 escribe `<w:spacing w:line="240"/>` sin `w:lineRule`. Word lo lee como interlineado sencillo, pero
# LibreOffice lo toma como interlineado fijo de 12 pt y el párrafo que contiene la imagen de un gráfico queda recortado
# a una línea (hallazgo de la práctica de Procesamiento, 2026-12-06). Se escribe `w:lineRule="auto"`, que es lo que el
# valor quiere decir: 240 es una línea, 276 es 1.15 líneas.

#' Agrega `w:lineRule="auto"` a cada `<w:spacing>` con `w:line` y sin regla, en el texto de una parte XML
#' @keywords internal
.docx_interlineado_auto_txt <- function(txt) {
  m <- gregexpr("<w:spacing\\b[^>]*>", txt, perl = TRUE)
  regmatches(txt, m) <- lapply(regmatches(txt, m), function(tags) {
    falta <- grepl("\\bw:line=", tags, perl = TRUE) & !grepl("\\bw:lineRule=", tags, perl = TRUE)
    tags[falta] <- sub("\\s*(/?>)$", " w:lineRule=\"auto\"\\1", tags[falta], perl = TRUE)
    tags
  })
  txt
}

#' Corrige el interlineado de un .docx ya escrito (cuerpo, estilos, encabezados y pies), en el lugar
#' @keywords internal
.docx_interlineado_auto <- function(path_docx) {
  if (!length(path_docx) || !nzchar(path_docx) || !file.exists(path_docx)) return(invisible(path_docx))
  tmp <- tempfile("docx_interlineado_")
  dir.create(tmp)
  on.exit(unlink(tmp, recursive = TRUE), add = TRUE)
  utils::unzip(path_docx, exdir = tmp)
  partes <- list.files(file.path(tmp, "word"), pattern = "^(document|styles|header[0-9]*|footer[0-9]*)\\.xml$", full.names = TRUE)
  cambio <- FALSE
  for (p in partes) {
    txt <- paste(readLines(p, warn = FALSE, encoding = "UTF-8"), collapse = "\n")
    nuevo_txt <- .docx_interlineado_auto_txt(txt)
    if (!identical(nuevo_txt, txt)) { writeLines(nuevo_txt, p, useBytes = TRUE); cambio <- TRUE }
  }
  if (!cambio) return(invisible(path_docx))
  archivos <- list.files(tmp, recursive = TRUE, all.files = TRUE, no.. = TRUE)
  archivos <- c("[Content_Types].xml", setdiff(archivos, "[Content_Types].xml"))
  destino <- normalizePath(path_docx, mustWork = TRUE)
  nuevo <- tempfile("docx_interlineado_", tmpdir = dirname(destino), fileext = ".docx")
  # Sólo si el zip sale bien reemplaza al original: un fallo deja el docx como estaba.
  ok <- tryCatch({ zip::zipr(zipfile = nuevo, files = archivos, root = tmp, mode = "mirror"); file.exists(nuevo) }, error = function(e) FALSE)
  if (!isTRUE(ok)) { unlink(nuevo); return(invisible(path_docx)) }
  if (!file.rename(nuevo, destino)) { file.copy(nuevo, destino, overwrite = TRUE); unlink(nuevo) }
  invisible(path_docx)
}
