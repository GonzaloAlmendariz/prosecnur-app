# El texto del cuadro junto al gráfico (y el de la narrativa) en párrafos: cada salto de línea que escribe el analista
# es un párrafo propio y una línea vacía, un párrafo vacío. Antes iba todo en un `fpar` con los "\n" dentro de su
# <a:t>, que PowerPoint y LibreOffice leen como nada: el texto salía en un solo párrafo justificado (prueba con
# Acreditación, 2026-12-20).

#' Párrafos de un texto con el formato del cuerpo
#'
#' @param texto Texto con saltos de línea ("\n", "\r\n").
#' @param prop `officer::fp_text` de las corridas.
#' @param fp_p `officer::fp_par` de cada párrafo.
#' @return Un `fpar` si el texto es de un párrafo; si no, un `block_list` de párrafos.
#' @keywords internal
.ppt_parrafos_cuerpo <- function(texto, prop, fp_p) {
  lineas <- strsplit(gsub("\r\n?", "\n", as.character(texto)[1]), "\n", fixed = TRUE)[[1]]
  if (length(lineas) <= 1L) return(officer::fpar(officer::ftext(as.character(texto)[1], prop = prop), fp_p = fp_p))
  parrafos <- lapply(lineas, function(l) officer::fpar(officer::ftext(if (nzchar(l)) l else "", prop = prop), fp_p = fp_p))
  do.call(officer::block_list, parrafos)
}
