# Margen de error de un indicador con el n efectivo de Kish (F5.2, decisión 27 del checklist de indicadores).

source("setup-load-all.R")

.mg_data <- function(n = 100, peso = NULL) {
  d <- data.frame(sat = as.character(rep(c(5, 1), length.out = n)), edad = rep(c(20, 40), length.out = n),
                  stringsAsFactors = FALSE)
  if (!is.null(peso)) d$peso <- rep(peso, length.out = n)
  d
}
.mg_pct <- list(id = "s", nombre = "Satisfechos", tipo = "porcentaje", columna = "sat", codigos = list("4", "5"))
.mg_prom <- list(id = "e", nombre = "Edad", tipo = "promedio", columna = "edad")

test_that("sin peso, un porcentaje de 50 % con 100 casos tiene 9.8 puntos de margen", {
  t <- indicadores_resumen(.mg_pct, .mg_data())$total
  expect_equal(t$valor, 50)
  expect_equal(t$n_efectivo, 100)
  expect_equal(t$margen, 100 * qnorm(0.975) * sqrt(0.25 / 100))
  expect_equal(round(t$margen, 1), 9.8)
})

test_that("con peso, el margen usa el n efectivo de Kish y crece frente al de los mismos casos sin peso", {
  d <- .mg_data(peso = c(1, 3))
  r <- indicadores_resumen(.mg_prom, d)
  t <- r$total
  w <- d$peso
  n_ef <- sum(w)^2 / sum(w^2)
  m <- sum(w * d$edad) / sum(w)
  v <- sum(w * (d$edad - m)^2) / sum(w)
  expect_equal(t$n_efectivo, n_ef)
  expect_lt(t$n_efectivo, 100)
  expect_equal(t$margen, qnorm(0.975) * sqrt(v / n_ef))
  expect_true(any(grepl("Kish", r$pie)))
})

test_that("la mediana no publica margen y una celda insuficiente tampoco", {
  med <- c(.mg_prom, list(resumen = "mediana"))
  expect_null(indicadores_resumen(med, .mg_data())$total$margen)
  t <- indicadores_resumen(.mg_pct, .mg_data(12))$total
  expect_identical(t$estado, "insuf")
  expect_null(t$margen)
  expect_null(t$n_efectivo)
})

test_that("cada grupo de un cruce lleva su propio margen", {
  d <- .mg_data()
  d$grupo <- rep(c("a", "b"), each = 50)
  r <- indicadores_resumen(.mg_pct, d, cruce = "grupo")
  for (g in r$grupos) {
    expect_equal(g$n_efectivo, 50)
    expect_equal(g$margen, 100 * qnorm(0.975) * sqrt(0.25 / 50))
  }
})

test_that("un porcentaje de 100 % o de 0 % no publica un margen de cero", {
  d <- data.frame(sat = rep("5", 30), stringsAsFactors = FALSE)
  t <- indicadores_resumen(.mg_pct, d)$total
  expect_equal(t$valor, 100)
  expect_identical(t$estado, "ok")
  expect_null(t$margen)
  d$sat <- "1"
  expect_null(indicadores_resumen(.mg_pct, d)$total$margen)
})

test_that("con pesos en cero mezclados, el n efectivo cuenta solo los casos con peso", {
  d <- .mg_data(peso = c(1, 1, 0))
  t <- indicadores_resumen(.mg_prom, d)$total
  w <- d$peso[d$peso > 0]
  expect_equal(t$n_efectivo, sum(w)^2 / sum(w^2))
})

test_that("si el estudio declara diseño, no se publica el margen y el pie dice por qué", {
  d <- .mg_data()
  d$aula <- rep(1:10, each = 10)
  sig <- list(metodo = "diseno", conglomerado = "aula")
  r <- indicadores_resumen(.mg_pct, d, significancia = sig)
  expect_null(r$total$margen)
  expect_null(r$total$n_efectivo)
  expect_true(INDICADORES_PIE_MARGEN_DISENO %in% r$pie)
  expect_false(any(grepl("^Margen de error al 95", r$pie)))
  expect_false(is.null(indicadores_resumen(.mg_pct, d, significancia = list(metodo = "simple"))$total$margen))
})
