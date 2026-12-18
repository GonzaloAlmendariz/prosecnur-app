source("setup-load-all.R")

test_that("el lote de miniaturas admite un informe multiactor de unas 300 láminas", {
  expect_gte(.MINIATURAS_MAX_LOTE, 300L)
  expect_true(is.integer(.MINIATURAS_MAX_LOTE))
})
