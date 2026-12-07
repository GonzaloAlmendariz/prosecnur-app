# Lo cubierto de la cuota en el PDF de avance de aulas.
#
# La cuota es por facultad y sexo y no se compensa (ADR 0079): lo que sobra en
# una celda no cubre lo que falta en otra. El PDF publicaba "Faltan 618" sumado
# celda a celda, pero su avance como efectivas sobre muestra: 2,272 de 2,500
# daba 90.9 %, mientras que lo que se cubrió de la cuota era 1,882 (75.3 %). Dos
# cifras para la misma pregunta en la misma portada, y la que leía el cliente
# era la favorable.
#
# Aquí el avance sale de lo mismo que el faltante: cuota menos lo que falta.
# "Efectivas" sigue siendo el conteo de encuestas efectivas, con sus sobrantes
# y las personas que no declararon sexo, y se publica aparte.

#' Cuánto de la cuota está cubierto.
#'
#' @param muestra,faltan totales de la cuota y de lo que falta, sumado este
#'   último celda a celda.
#' @return número, o `NA` si no se puede afirmar.
#' @noRd
.marp_cubierto <- function(muestra, faltan) {
  m <- suppressWarnings(as.numeric(muestra))[1L]
  f <- suppressWarnings(as.numeric(faltan))[1L]
  if (!is.finite(m) || !is.finite(f)) return(NA_real_)
  max(m - f, 0)
}

#' La tabla "Avance general" del PDF con el avance medido contra lo cubierto.
#'
#' Reescribe las filas "Avance muestra" y "Avance sobremuestra" y agrega, bajo
#' "Efectivas", la fila "Efectivas dentro de la cuota", que es el numerador de
#' ese avance. La tabla del libro no se toca: esto sólo pasa en el documento de
#' cliente.
#'
#' @param general salida de `.calag_tabla_general()`.
#' @return la misma tabla; sin las filas que necesita, tal como vino.
#' @noRd
.marp_general_en_cuota <- function(general) {
  if (!is.data.frame(general) || !nrow(general) || ncol(general) < 2L) return(general)
  ind <- names(general)[[1L]]
  rot <- as.character(general[[ind]])
  i_ef <- match("Efectivas", rot)
  i_mu <- match("Muestra", rot)
  i_fm <- match("Faltantes para la muestra", rot)
  i_am <- match("Avance muestra", rot)
  if (anyNA(c(i_ef, i_mu, i_fm, i_am))) return(general)

  cols <- names(general)[-1L]
  num <- function(i, c) suppressWarnings(as.numeric(general[[c]][[i]]))
  tasa <- function(cub, meta) if (is.finite(cub) && is.finite(meta) && meta > 0) cub / meta else NA_real_

  cubierto <- vapply(cols, function(c) .marp_cubierto(num(i_mu, c), num(i_fm, c)), numeric(1))
  for (k in seq_along(cols)) {
    general[[cols[[k]]]][[i_am]] <- tasa(cubierto[[k]], num(i_mu, cols[[k]]))
  }

  i_sm <- match("Sobremuestra", rot)
  i_fs <- match("Faltantes para la sobremuestra", rot)
  i_as <- match("Avance sobremuestra", rot)
  if (!anyNA(c(i_sm, i_fs, i_as))) {
    for (k in seq_along(cols)) {
      cub_sm <- .marp_cubierto(num(i_sm, cols[[k]]), num(i_fs, cols[[k]]))
      general[[cols[[k]]]][[i_as]] <- tasa(cub_sm, num(i_sm, cols[[k]]))
    }
  }

  nueva <- general[i_ef, , drop = FALSE]
  nueva[[ind]] <- "Efectivas dentro de la cuota"
  for (k in seq_along(cols)) nueva[[cols[[k]]]] <- cubierto[[k]]
  out <- rbind(general[seq_len(i_ef), , drop = FALSE], nueva,
               general[-seq_len(i_ef), , drop = FALSE])
  rownames(out) <- NULL
  out
}
