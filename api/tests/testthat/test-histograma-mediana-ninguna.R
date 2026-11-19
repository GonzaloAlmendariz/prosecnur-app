source("setup-load-all.R")

# CCSS Perfil 2026, revisión del coordinador de la v7.34 (19-11-2026): en el histograma de edad la marca coral de la
# mediana (la línea, el valor del eje en coral o el triángulo) "se sigue viendo mal". Opción general `marca_mediana =
# "ninguna"`: solo el texto "Mediana: N años" sobre la barra de la mediana, sin línea, sin triángulo y con el valor del
# eje en el color de los demás. En la lámina y en el Word.

.hmn_espec <- function(marca) {
  x <- c(18, rep(19, 29), rep(20, 84), rep(21, 103), rep(22, 73), rep(23, 57), rep(24, 26), rep(25, 7), rep(26, 6), rep(27, 5),
         28, rep(29, 5), rep(31, 3))
  attr(.histograma_recetario(x, limite_superior = 30, mostrar_frecuencia = TRUE, unidad = "años", marca_mediana = marca), "pulso_espec")
}

test_that("la opción \"ninguna\" existe en el registro y en la espec", {
  expect_identical(.lam_hist_marca("ninguna"), "ninguna")
  a <- Filter(function(x) identical(x$name, "marca_mediana"), .GRAFICADORES_META$p_histograma$args)[[1]]
  expect_true("ninguna" %in% vapply(a$choices, `[[`, "", "value"))
  expect_identical(.hmn_espec("ninguna")$marca_mediana, "ninguna")
})

test_that("lámina: con \"ninguna\" queda solo el rótulo, sin línea, sin triángulo y sin valor del eje en coral", {
  e <- .hmn_espec("ninguna"); lz <- .lam_lienzo(); .lam_histograma_distribucion(lz, e, 0.8, 1.6, 11.7, 6.6)
  f <- unlist(lz$formas)
  expect_false(any(grepl('name="histograma:mediana"', f, fixed = TRUE)))
  expect_false(any(grepl('prst="triangle"', f, fixed = TRUE)))
  val <- f[grepl('name="histograma:valor"', f, fixed = TRUE)]
  expect_false(any(grepl(.lam_hex(.std_color("coral")), val)))
  rot <- f[grepl('name="histograma:texto_mediana"', f, fixed = TRUE)]
  expect_length(rot, 1L); expect_match(rot, "Mediana: 21 años")
})

test_that("Word: con \"ninguna\" no hay línea ni triángulo y el rótulo queda sobre todas las cifras", {
  e <- .hmn_espec("ninguna"); g <- .word_g_hist(e)
  b <- suppressWarnings(ggplot2::ggplot_build(g))
  expect_length(Filter(function(l) all(c("xend", "yend") %in% names(l)), b$data), 0L)
  expect_length(Filter(function(l) "shape" %in% names(l) && any(l$shape == 17), b$data), 0L)
  hp <- attr(g, "alto") - 10 / 72; u <- diff(b$layout$panel_params[[1]]$y.range) / hp
  pct <- Filter(function(l) "label" %in% names(l) && any(grepl("%$", l$label)), b$data)[[1]]
  rot <- Filter(function(l) "label" %in% names(l) && any(grepl("^Mediana", l$label)), b$data)[[1]]
  expect_gte(rot$y, max(pct$y + .word_pt(8.5, "cifra") * ggplot2::.pt / 72 * u))
  expect_equal(rot$x, e$x_mediana + 1)
})
