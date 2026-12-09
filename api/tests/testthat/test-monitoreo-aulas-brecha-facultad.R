test_that("las efectivas sin sexo se descuentan de las faltas de la facultad", {
  celdas <- list(list(target = 4, observed = 0), list(target = 4, observed = 0))
  # 2 efectivas sin sexo: faltan 6, no 8.
  expect_equal(monitoreo_aulas_brecha_facultad(8, 2, celdas), 6)
})

test_that("con todas las efectivas en sus celdas la brecha es la suma de faltas", {
  celdas <- list(list(target = 4, observed = 6), list(target = 4, observed = 0))
  # El exceso de una celda no cubre la otra: faltan 4 aunque el neto sea 2.
  expect_equal(monitoreo_aulas_brecha_facultad(8, 6, celdas), 4)
})

test_that("el descuento nunca baja del neto de la facultad", {
  celdas <- list(list(target = 4, observed = 1), list(target = 4, observed = 0))
  expect_equal(monitoreo_aulas_brecha_facultad(8, 9, celdas), 0)
  expect_equal(monitoreo_aulas_brecha_facultad(8, 3, celdas), 5)
})

test_that("sin celdas útiles la brecha es el neto y sin cuota es NA", {
  expect_equal(monitoreo_aulas_brecha_facultad(8, 3), 5)
  expect_true(is.na(monitoreo_aulas_brecha_facultad(NA, 3)))
})
