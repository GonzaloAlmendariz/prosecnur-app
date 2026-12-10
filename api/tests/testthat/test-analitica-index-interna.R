# Mapa de módulos (2026-12-10): `_index`, la llave de fila que agregan la plataforma o Codificación, no es una
# variable de Analítica ni del libro de códigos.

test_that("_index es plumbing: queda fuera de Analítica y de la exportación", {
  data <- data.frame(`_index` = 1:3, p1 = c(1, 2, 1), check.names = FALSE)
  expect_true("_index" %in% .analitica_base_internal_cols(data))
  expect_false("p1" %in% .analitica_base_internal_cols(data))
  expect_true("_index" %in% .analitica_unified_exclusions(data, rp_inst = NULL))
})
