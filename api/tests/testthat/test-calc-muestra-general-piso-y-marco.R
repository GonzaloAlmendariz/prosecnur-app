# Validación de punta a punta de Cálculo de muestra (2026-12-10): el piso por
# estrato aleja el reparto del proporcional aunque no haya p por estrato, y los
# estratos que no suman el marco se avisan.

.cm_test_comp_estr <- function(N, estratos, extra = list()) {
  list(
    tecnica = "prob_estratificado",
    marco = list(marco_validado = N, estado = "validado", estratos = estratos),
    parametros = modifyList(list(z = 1.96, p = 0.5, e = 0.05, deff = 1,
                                 tasa_respuesta = 1, oversample_pct = 0), extra)
  )
}

test_that("un piso que mueve el reparto publica el error estratificado real", {
  est <- list(list(label = "A", N = 9800), list(label = "B", N = 200))
  r <- calc_muestra_calcular_componente(.cm_test_comp_estr(10000, est, list(n_minimo_estrato = 30)))
  n_h <- vapply(r$distribucion_estratos, `[[`, integer(1), "n")
  expect_equal(n_h, c(340L, 30L))
  # e = z * sqrt(sum(W^2 * p q (1 - n/N) / n)) a mano
  W <- c(9800, 200) / 10000
  esperado <- 1.96 * sqrt(sum(W^2 * 0.25 * (1 - n_h / c(9800, 200)) / n_h))
  expect_equal(r$precision_alcanzada, esperado, tolerance = 1e-9)
  expect_gt(r$precision_alcanzada, 0.05)
  expect_match(r$advertencia, "piso de 30 por estrato", fixed = TRUE)
})

test_that("sin piso que muerda, el error sigue siendo el de la fórmula y no hay aviso", {
  est <- list(list(label = "A", N = 6000), list(label = "B", N = 4000))
  r <- calc_muestra_calcular_componente(.cm_test_comp_estr(10000, est, list(n_minimo_estrato = 30)))
  expect_equal(r$n_teorico, 370L)
  expect_equal(r$precision_alcanzada, calc_e_desde_n_muestra(n = 370, N = 10000, p = 0.5, z = 1.96, deff = 1))
  expect_false(grepl("supera el declarado", r$advertencia, fixed = TRUE))
  expect_false(grepl("Los estratos suman", r$advertencia, fixed = TRUE))
})

test_that("estratos que no suman el marco se avisan con las dos cifras", {
  est <- list(list(label = "A", N = 6000), list(label = "B", N = 4000))
  r <- calc_muestra_calcular_componente(.cm_test_comp_estr(5000, est))
  expect_match(r$advertencia, "Los estratos suman 10 000 y el marco declara 5 000", fixed = TRUE)
})

test_that("la memoria de cálculo usa la fórmula estratificada cuando el piso movió el reparto", {
  est <- list(list(label = "A", N = 9800), list(label = "B", N = 200))
  comp <- .cm_test_comp_estr(10000, est, list(n_minimo_estrato = 30))
  r <- calc_muestra_calcular_componente(comp)
  ultima <- utils::tail(r$memoria_calculo, 1)
  expect_match(ultima$formula, "Σ W_h² S_h²", fixed = TRUE)
  expect_equal(ultima$resultado, .cm_general_num(r$precision_alcanzada, 4L))
})
