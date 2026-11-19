source("setup-load-all.R")

# CCSS Perfil 2026, PPT v7.34 (lámina 19): el rótulo "Presencia de cada persona en la crianza" sobre el panel izquierdo
# de la lámina de mapas no cabía en su caja de una línea (0.3 in) y la segunda línea quedaba tapada por la tarjeta.
# Regla: la pregunta encima de una tarjeta va en una línea; si no cabe a 11 pt, baja de cuerpo hasta 9 pt.

.lmp_sz <- function(texto, w) {
  lz <- .lam_lienzo(); .lam_mapa_pregunta(lz, texto, 1, 1, w)
  f <- unlist(lz$formas); as.integer(sub('.*sz="([0-9]+)".*', "\\1", f[grepl('name="mapa:pregunta"', f)])) / 100
}

test_that("la pregunta corta conserva 11 pt y la larga baja hasta caber en una línea", {
  expect_equal(.lmp_sz("Lugar de nacimiento de la madre", 2.77), 11)
  t <- "Presencia de cada persona en la crianza"; w <- 2.77
  pt <- .lmp_sz(t, w)
  expect_lt(pt, 11); expect_gte(pt, 9)
  expect_lte(.lam_ancho_tinta(t, pt, TRUE), w)
})
