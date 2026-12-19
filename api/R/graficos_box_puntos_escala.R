# Top Two Box según los puntos de la escala (decisión D6 de la revisión metodológica, 2026-12-19).
#
# El Top Two Box suma las dos respuestas más altas de una escala de cuatro opciones o más. En una escala de tres
# (de acuerdo, ni de acuerdo ni en desacuerdo, en desacuerdo) dos de tres opciones ya son casi toda la escala: ahí se
# usa el Top Box, la opción más alta sola. La misma regla rige en el tablero (`bloques/topTwoBox.ts`).
#
# Los puntos se cuentan sin las respuestas de falta de información (SIN INF, códigos 90-99), que nunca suman.

#' Rótulo de la columna de un box que suma una sola respuesta de una escala de tres o más
#' @keywords internal
.PPT_ROTULO_TOP_BOX <- "Top Box"

#' Decide si el Top Two Box declarado se dibuja según los puntos de la escala
#'
#' @param preset "top2box", "top3box" o "bottom2box".
#' @param cols Columnas que suma el box (ya sin las especiales).
#' @param n_puntos Opciones sustantivas de la escala.
#' @param rotulo Rótulo de partida de la columna.
#' @return Lista con `dibujar`, `rotulo` y `aviso` (texto o NULL).
#' @keywords internal
.box_regla_puntos <- function(preset, cols, n_puntos, rotulo) {
  si <- function(r = rotulo) list(dibujar = TRUE, rotulo = r, aviso = NULL)
  if (!preset %in% c("top2box", "bottom2box")) return(si())
  nombre <- if (identical(preset, "top2box")) "Top Two Box" else "Bottom Two Box"
  if (n_puntos == 3L && length(cols) >= 2L) {
    return(list(dibujar = FALSE, rotulo = rotulo, aviso = sprintf(
      "la columna \"%s\" se omite: la escala tiene tres opciones y el %s se usa con cuatro o más. Para el %s, declara solo la respuesta más alta.",
      nombre, nombre, if (identical(preset, "top2box")) "Top Box" else "Bottom Box")))
  }
  if (n_puntos >= 3L && length(cols) == 1L) return(si(if (identical(preset, "top2box")) .PPT_ROTULO_TOP_BOX else "Bottom Box"))
  si()
}
