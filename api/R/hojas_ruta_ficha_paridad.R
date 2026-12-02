# hojas_ruta_ficha_paridad.R: cada ficha de UMP ocupa un número par de páginas.
#
# El juego territorial se imprime en A4 a doble cara (LEEME de impresión, ADR 0155 §6). La ficha es la página
# de datos y cuota más el mapa de contexto; cuando el mapa no se podía dibujar, la ficha quedaba en una sola
# página y, en el PDF unificado de titulares o de reemplazos, la cara 1 de la ficha siguiente caía al dorso
# de esta. Aquí se completa con un reverso en blanco para que cada ficha empiece en una hoja nueva.

# Páginas de cada ficha impresa: datos y cuota en la cara 1; el mapa, o el reverso en blanco, en la cara 2.
# El LEEME de impresión (collection_territorial_leeme.R) cuenta con este mismo número.
.HOJAS_RUTA_FICHA_PAGINAS <- 2L

.hojas_ruta_pdf_paginas <- function(path) {
  if (!length(path) || !file.exists(path)) return(0L)
  as.integer(qpdf::pdf_length(path))
}

# Una página A4 vertical vacía, del tamaño de la cara 1 de la ficha.
.hojas_ruta_pdf_en_blanco <- function(out_pdf) {
  previo <- grDevices::dev.cur()
  pulso_pdf_abrir(out_pdf, pulso_pdf_geo("portrait"))
  grid::grid.newpage()
  grDevices::dev.off()
  if (previo > 1L) grDevices::dev.set(previo)
  invisible(out_pdf)
}

#' Une la cara 1 de la ficha con su mapa y completa con reversos en blanco hasta un múltiplo de
#' `.HOJAS_RUTA_FICHA_PAGINAS`. `mapa` NULL o inexistente: el mapa no se dibujó.
#' @return `out_pdf`, con el número de páginas en `attr(, "paginas")`.
#' @keywords internal
.hojas_ruta_ficha_a_par <- function(pagina, mapa, out_pdf) {
  partes <- c(pagina, if (length(mapa) && file.exists(mapa)) mapa)
  n <- sum(vapply(partes, .hojas_ruta_pdf_paginas, integer(1)))
  falta <- (-n) %% .HOJAS_RUTA_FICHA_PAGINAS
  if (falta > 0L) {
    blanco <- tempfile("ficha_reverso_", fileext = ".pdf")
    on.exit(unlink(blanco), add = TRUE)
    .hojas_ruta_pdf_en_blanco(blanco)
    partes <- c(partes, rep(blanco, falta))
  }
  .hojas_ruta_combinar_pdf(partes, out_pdf)
  structure(out_pdf, paginas = n + falta)
}
