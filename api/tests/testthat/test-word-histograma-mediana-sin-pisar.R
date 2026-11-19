source("setup-load-all.R")

# CCSS Perfil 2026, Word v7.33 (Gráfico 7, edad): la línea y "Mediana: 21 años" se montaban sobre "26%" de la barra de
# 21, que es la más alta. La línea bajaba hasta `v + 0.13·max`, dentro de la cifra, y el rótulo quedaba pegado a ella.
# Regla: la marca de la mediana nunca pisa una cifra, cualquiera sea la barra de la mediana.

.whm_geo <- function(g) {
  b <- suppressWarnings(ggplot2::ggplot_build(g))
  yr <- b$layout$panel_params[[1]]$y.range
  hp <- attr(g, "alto") - (6 + 4) / 72                       # margen de .word_tema(): 6 pt arriba, 4 abajo
  list(b = b, u = diff(yr) / hp, yr = yr)                    # unidades del eje por pulgada
}
.whm_capa <- function(b, patron) Filter(function(l) "label" %in% names(l) && any(grepl(patron, l$label)), b$data)

test_that("la línea y el rótulo de la mediana del Word quedan por encima de todas las cifras (mediana en la barra más alta)", {
  x <- rep(18:30, c(2, 29, 84, 103, 73, 57, 26, 7, 6, 5, 1, 5, 3))
  e <- attr(.histograma_recetario(x, unidad = "años"), "pulso_espec")
  expect_equal(e$mediana, 21)
  g <- .word_g_hist(e); geo <- .whm_geo(g); u <- geo$u
  alto_cifra <- .word_pt(8.5, "cifra") * ggplot2::.pt / 72 * u          # alto de la caja de la cifra, en unidades del eje
  pct <- .whm_capa(geo$b, "%$")[[1]]
  tope <- pct$y + alto_cifra                                             # vjust = 0: la cifra va de y a y + alto
  k_med <- e$x_mediana + 1
  seg <- Filter(function(l) all(c("xend", "yend") %in% names(l)), geo$b$data)
  if (length(seg)) expect_gte(min(seg[[1]]$y, seg[[1]]$yend), tope[pct$x == k_med] + 0.02 * u)   # la línea termina sobre la cifra
  rot <- .whm_capa(geo$b, "^Mediana")[[1]]
  expect_equal(rot$x, k_med); expect_equal(rot$hjust, 0.5)              # centrado sobre la barra de la mediana
  expect_gte(rot$y, max(tope) + 0.02 * u)                                # el rótulo, por encima de toda cifra
  expect_lte(rot$y + .word_pt(9, "cifra") * ggplot2::.pt / 72 * u, geo$yr[2] + 1e-9)   # y dentro de la figura
})

test_that("con la mediana en una barra baja la línea baja hasta su cifra y el rótulo sigue sobre todas", {
  x <- rep(18:24, c(80, 60, 10, 12, 50, 70, 90))
  e <- attr(.histograma_recetario(x, unidad = "años"), "pulso_espec")
  g <- .word_g_hist(e); geo <- .whm_geo(g); u <- geo$u
  alto_cifra <- .word_pt(8.5, "cifra") * ggplot2::.pt / 72 * u
  pct <- .whm_capa(geo$b, "%$")[[1]]; tope <- pct$y + alto_cifra
  seg <- Filter(function(l) all(c("xend", "yend") %in% names(l)), geo$b$data)[[1]]
  expect_gte(min(seg$y, seg$yend), tope[pct$x == e$x_mediana + 1] + 0.02 * u)
  rot <- .whm_capa(geo$b, "^Mediana")[[1]]
  expect_gte(rot$y, max(tope) + 0.02 * u)
  e$marca_mediana <- "triangulo"                                         # la variante del triángulo: rótulo arriba a la derecha
  g2 <- .word_g_hist(e); geo2 <- .whm_geo(g2)
  pct2 <- .whm_capa(geo2$b, "%$")[[1]]
  rot2 <- .whm_capa(geo2$b, "^Mediana")[[1]]
  expect_gte(rot2$y, max(pct2$y + .word_pt(8.5, "cifra") * ggplot2::.pt / 72 * geo2$u) + 0.02 * geo2$u)
})
