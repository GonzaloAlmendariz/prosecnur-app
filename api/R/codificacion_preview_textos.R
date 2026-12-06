# Ejemplos de "Lo que escribieron" en Codificación > Preguntas.
#
# Las respuestas se agrupan por su forma normalizada (sin tildes, en minúsculas, `.normalize_text`) para contarlas,
# pero el ejemplo se muestra como se escribió: de cada grupo, la escritura más frecuente ("Me lo contó un docente" y no
# "me lo conto un docente"), igual que en Codificar.

#' Las `k` respuestas más frecuentes, cada una con su escritura más frecuente
#' @param vals respuestas tal como vienen en la base (sin vacíos).
#' @param normed su forma normalizada, del mismo largo.
#' @keywords internal
.codif_preview_textos <- function(vals, normed, k = 5L) {
  vals <- trimws(as.character(vals))
  ok <- !is.na(normed) & nzchar(normed)
  vals <- vals[ok]
  normed <- normed[ok]
  if (!length(normed)) return(character(0))
  tab <- sort(table(normed), decreasing = TRUE)
  claves <- head(names(tab), k)
  out <- vapply(claves, function(cl) {
    escrituras <- table(vals[normed == cl])
    if (!length(escrituras)) return(cl)
    names(escrituras)[which.max(escrituras)]
  }, character(1), USE.NAMES = FALSE)
  Encoding(out) <- "UTF-8"
  out
}
