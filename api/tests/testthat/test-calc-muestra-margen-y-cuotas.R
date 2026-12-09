# Evaluación funcional del 09-12-2026 de Cálculo de muestra: margen del total en la matriz territorio ×
# servicio.

test_that("el margen del total de estratos dimensionados por separado es el estratificado", {
  e1 <- calc_e_desde_n_muestra(370, 10000)
  e2 <- calc_e_desde_n_muestra(278, 1000)
  e <- .cm_margen_total_estratificado(list(list(N = 10000, precision_e = e1), list(N = 1000, precision_e = e2)))
  # El MAS sobre ΣN publicaba ±3.7 %; el estimador ponderado tiene ±4.6 %.
  expect_equal(e, 0.0456791, tolerance = 1e-4)
  expect_gt(e, calc_e_desde_n_muestra(648, 11000) + 0.005)
  expect_true(is.na(.cm_margen_total_estratificado(list(list(N = 10, precision_e = NA)))))
})
