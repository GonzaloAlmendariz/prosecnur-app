# =============================================================================
# reporte_word_partir_pagina.R — una figura del Word que no cabe en la página se parte por su alto (W2)
# =============================================================================
#
# W2 (Gonzalo, 2026-12-19): "si la figura juntada no cabe en la página, se parte". Antes el Word cortaba una batería donde
# la cortaba el PPT (R0, octubre de 2026) o en tramos de seis barras, y una figura más alta que la página se insertaba
# reducida entera (reporte_word_figura_alta.R), con la letra más chica que la de sus vecinas. Ahora una escala apilada de
# varias filas que no cabe se parte en el menor número de figuras parejas que quepan en la página del Word; cada parte
# repite el título (ítem 30 de Procesamiento: sin "(1 de 2)") y lleva su base. Lo que no es una escala de varias filas
# sigue el camino de siempre (se reduce entera y avisa si la letra queda chica).

#' Sub-espec de una escala con las filas `idx` (índices de la espec original, ya en el orden en que se dibujan)
#' @keywords internal
.word_escala_sub <- function(espec, idx) {
  sub <- espec
  fila <- function(m) if (is.null(m)) NULL else m[idx, , drop = FALSE]
  sub$filas <- espec$filas[idx, , drop = FALSE]
  for (k in c("unidades", "cifras", "anchos", "dibujar", "proporciones")) if (!is.null(espec[[k]])) sub[[k]] <- fila(espec[[k]])
  for (b in c("box", "box2")) {
    bx <- espec[[b]]
    if (is.null(bx)) next
    for (k in c("unidades", "cifras", "casos")) if (length(bx[[k]]) == NROW(espec$filas)) bx[[k]] <- bx[[k]][idx]
    sub[[b]] <- bx
  }
  if (is.list(sub$orden)) { sub$orden$aplicado <- seq_along(idx); sub$orden$origen <- seq_along(idx) }
  sub
}

#' Parte en figuras que caben en la página del Word una escala apilada que no cabe (W2)
#'
#' @param p ggplot del motor con su `pulso_espec` de tipo escala.
#' @param g Gráfico Word ya dibujado (`.word_grafico(p)`), con su atributo `alto`.
#' @param alto_max Alto máximo de una figura en la página (`.word_figura_alto_max`).
#' @return Lista de gráficos Word (uno solo si cabe o no se puede partir). Cada parte conserva la fila Total arriba de la
#'   primera parte y el orden de las filas.
#' @keywords internal
.word_figura_partir <- function(p, g, alto_max) {
  alto <- attr(g, "alto") %||% NA_real_
  espec <- attr(p, "pulso_espec")
  if (!is.finite(alto) || alto <= alto_max || !is.list(espec) || !identical(espec$tipo, "escala")) return(list(g))
  nf <- NROW(espec$filas)
  if (nf < 2L) return(list(g))
  orden <- espec$orden$aplicado %||% seq_len(nf)
  for (k in seq.int(max(2L, ceiling(alto / alto_max)), nf)) {
    tramos <- .word_criterio_tramos(nf, tope = ceiling(nf / k))   # partes parejas (7 = 3 + 4), en el orden de dibujo
    partes <- tryCatch(lapply(tramos, function(tr) {
      sp <- .word_escala_sub(espec, orden[tr])
      gp <- .word_g_escala(sp)
      attr(gp, "renderer") <- "escala"
      attr(gp, "pulso_espec_parte") <- sp
      gp
    }), error = function(e) NULL)
    if (is.null(partes)) return(list(g))
    if (all(vapply(partes, function(x) (attr(x, "alto") %||% 0) <= alto_max, TRUE))) return(partes)
  }
  list(g)
}
