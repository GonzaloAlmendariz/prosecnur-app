test_that("el mapa conserva el filtro fijo del bloque", {
  filtro <- list(variable = "cod", codigo = "1")
  b <- list(id = "m1", tipo = "mapa_cobertura", consulta = list(medida = "frecuencia", variables = list("A5"), filtro = filtro))
  q <- .tablero_geo_consulta(b, "A5")
  expect_equal(q$filtro$variable, "cod")
  b2 <- list(id = "m2", tipo = "mapa_resultado", consulta = list(medida = "frecuencia", variables = list("P1"), filtro = filtro))
  q2 <- .tablero_geo_consulta(b2, "A5")
  expect_equal(q2$filtro$variable, "cod")
})
