# Con ggplot2 4 y cowplot 1.1.3, `cowplot::get_legend()` devuelve la caja vacía de la derecha cuando la leyenda va
# abajo: el histograma por grupos salía sin leyenda y nada decía qué color era cada grupo (recetario, lámina de meses
# hasta el primer empleo, 2026-12-09). Todos los graficadores piden la leyenda por `.pulso_leyenda_grob()`.

test_that("ningún graficador llama a cowplot::get_legend fuera del helper", {
  dir_r <- testthat::test_path("..", "..", "R")
  fuentes <- list.files(dir_r, pattern = "\\.R$", full.names = TRUE)
  expect_gt(length(fuentes), 200)
  con_llamada <- Filter(function(f) {
    any(grepl("cowplot::get_legend(", readLines(f, warn = FALSE), fixed = TRUE))
  }, fuentes)
  expect_identical(basename(con_llamada), "graficos_leyenda_grob.R")
})

test_that(".pulso_leyenda_grob encuentra la leyenda de abajo", {
  skip_if_not_installed("ggplot2")
  d <- data.frame(x = c("a", "b", "a"), g = c("Hombre", "Mujer", "Mujer"))
  p <- ggplot2::ggplot(d, ggplot2::aes(x, fill = g)) + ggplot2::geom_bar() +
    ggplot2::theme(legend.position = "bottom")
  leg <- .pulso_leyenda_grob(p)
  expect_s3_class(leg, "gtable")
  sin <- .pulso_leyenda_grob(p + ggplot2::theme(legend.position = "none"))
  expect_null(sin)
})
