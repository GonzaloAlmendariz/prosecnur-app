# Evaluación funcional del 09-12-2026 de Cálculo de muestra: margen del total en la matriz territorio ×
# servicio, tope de la cuota de aulas en las aulas del estrato.

test_that("el margen del total de estratos dimensionados por separado es el estratificado", {
  e1 <- calc_e_desde_n_muestra(370, 10000)
  e2 <- calc_e_desde_n_muestra(278, 1000)
  e <- .cm_margen_total_estratificado(list(list(N = 10000, precision_e = e1), list(N = 1000, precision_e = e2)))
  # El MAS sobre ΣN publicaba ±3.7 %; el estimador ponderado tiene ±4.6 %.
  expect_equal(e, 0.0456791, tolerance = 1e-4)
  expect_gt(e, calc_e_desde_n_muestra(648, 11000) + 0.005)
  expect_true(is.na(.cm_margen_total_estratificado(list(list(N = 10, precision_e = NA)))))
})

test_that("la cuota de aulas no pasa de las aulas del estrato y el sobrante va a los demás (decisión 09-12-2026)", {
  df <- data.frame(
    stratum = c(rep("FAC1", 3), rep("FAC2", 12)),
    eligible_n = c(rep(40, 3), rep(5, 12)),
    stringsAsFactors = FALSE
  )
  q <- .cm_aulas_quota_by_stratum(df, 6L)
  expect_equal(unname(q[c("FAC1", "FAC2")]), c(3L, 3L))
  expect_equal(.cm_aulas_estratos_topados(df, 6L, q), "FAC1")
})

test_that("sin estratos topados la cuota de aulas no cambia", {
  df <- data.frame(stratum = c(rep("A", 10), rep("B", 10)), eligible_n = c(rep(30, 10), rep(10, 10)))
  q <- .cm_aulas_quota_by_stratum(df, 8L)
  expect_equal(unname(q[c("A", "B")]), c(6L, 2L))
  expect_length(.cm_aulas_estratos_topados(df, 8L, q), 0L)
})

