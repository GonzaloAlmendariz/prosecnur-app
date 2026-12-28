# lamina_radar_trazos.R — dos públicos de color parecido se distinguen en el radar por su trazo.
#
# En la paleta de públicos hay dos azules (Docentes y Administrativos, o el quinto público de un informe). En una barra o
# una tabla cada uno lleva su nombre al lado; en el radar las líneas se cruzan y solo se reconocían donde iban separadas
# (revisión de aspecto de Acreditación, 2026-12-28). El color de cada público no cambia de una lámina a otra: el segundo
# de los dos va con línea discontinua y puntos sin relleno, y la leyenda y la franja de su columna lo repiten.

#' Públicos que van con trazo discontinuo: los de color parecido a uno anterior de trazo continuo
#' @param colores Colores de los públicos, en su orden.
#' @return Vector lógico del mismo largo.
#' @keywords internal
.lam_radar_discontinuos <- function(colores) {
  cols <- unlist(colores, use.names = FALSE); out <- rep(FALSE, length(cols))
  for (i in seq_along(cols)[-1]) out[i] <- any(vapply(which(!out[seq_len(i - 1L)]), function(j) .contraste_colores_cercanos(cols[c(j, i)]), TRUE))
  out
}

#' Los colores para la leyenda, con la marca (`hueco`) de los públicos de trazo discontinuo
#' @keywords internal
.lam_radar_colores_leyenda <- function(colores) structure(unlist(colores), hueco = .lam_radar_discontinuos(colores))

#' ¿El elemento `i` de estos colores va con marca sin relleno?
#' @keywords internal
.lam_color_hueco <- function(cols, i) isTRUE(attr(cols, "hueco", exact = TRUE)[i])
