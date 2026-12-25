source("setup-load-all.R")

# Una pregunta que un público no respondió no vale 0 %: el radar no lleva su línea al centro ni ajusta el eje a ese 0, la
# tabla escribe "—" y la maqueta de Láminas recibe el hueco.

.rsd_datos <- function() {
  d <- expand.grid(eje = c("A", "B", "C", "D"), grupo = c("Docentes", "Estudiantes"), stringsAsFactors = FALSE)
  d$valor <- c(0.87, 0.9, 0.77, 0.81, 0.86, 0.73, NA, 0.74); d
}
.rsd_plot <- function(d = .rsd_datos(), ...) suppressMessages(suppressWarnings(graficar_radar(d, var_eje = "eje", var_grupo = "grupo", var_valor = "valor", ...)))

test_that("los tramos son los vértices seguidos con dato; completo, vuelve al primero", {
  expect_identical(.radar_tramos(rep(TRUE, 4)), list(c(1L, 2L, 3L, 4L, 1L)))
  expect_identical(.radar_tramos(c(TRUE, TRUE, FALSE, TRUE)), list(c(4L, 1L, 2L)))
  expect_identical(.radar_tramos(c(FALSE, TRUE, FALSE, TRUE)), list(2L, 4L))
  expect_identical(.radar_tramos(c(FALSE, FALSE)), list())
})

test_that("la especificación marca el hueco, escribe raya y no baja el eje a 0", {
  skip_if_not_installed("ggplot2")
  e <- attr(.rsd_plot(), "pulso_espec")
  expect_identical(unname(e$cifras[, "Estudiantes"]), c("86%", "73%", "—", "74%"))
  expect_identical(unname(.radar_con_dato(e, "Estudiantes")), c(TRUE, TRUE, FALSE, TRUE))
  expect_true(all(.radar_con_dato(e, "Docentes")))
  expect_gt(e$lo, 0)
  expect_true(is.na(.radar_valores(e)[3, "Estudiantes"]))
  d <- .rsd_datos(); d$valor[7] <- 0.75
  expect_null(attr(.rsd_plot(d), "pulso_espec")$sin_dato)   # completo, la especificación es la de siempre
})

test_that("la maqueta recibe el hueco como nulo", {
  skip_if_not_installed("ggplot2")
  g <- .maqueta_dibujo(attr(.rsd_plot(), "pulso_espec"))$grupos
  expect_identical(is.na(unlist(g[[2]]$v)), c(FALSE, FALSE, TRUE, FALSE)); expect_false(anyNA(unlist(g[[1]]$v)))
})

test_that("el Word corta la línea y las competencias no dibujan un punto en 0", {
  skip_if_not_installed("ggplot2")
  e <- attr(.rsd_plot(), "pulso_espec")
  capas <- function(g, geom) Filter(function(l) inherits(l$geom, geom), g$layers)
  linea <- .word_g_radar(e); d <- capas(linea, "GeomPath"); d <- d[[length(d)]]$data
  expect_identical(sum(d$a == "Estudiantes"), 3L); expect_identical(sum(d$a == "Docentes"), 5L)
  puntos <- capas(.word_g_competencias(e), "GeomPoint")[[1]]$data
  expect_identical(nrow(puntos), 7L); expect_gt(min(puntos$v), 70)
})
